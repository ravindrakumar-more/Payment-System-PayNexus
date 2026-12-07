package com.paynexus.gateway.internal;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import com.paynexus.gateway.MerchantApplied;
import com.paynexus.gateway.MerchantStatusChanged;
import com.paynexus.identity.UserAccounts;
import com.paynexus.identity.UserView;
import com.paynexus.shared.Ids;
import com.paynexus.shared.crypto.FieldEncryptor;
import com.paynexus.shared.crypto.Hashing;
import com.paynexus.shared.error.ApiException;
import com.paynexus.shared.security.ApiKeyAuthenticator;
import com.paynexus.shared.security.MerchantPrincipal;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class MerchantService implements ApiKeyAuthenticator {

    private final MerchantRepository merchants;
    private final UserAccounts users;
    private final FieldEncryptor encryptor;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    MerchantService(MerchantRepository merchants, UserAccounts users, FieldEncryptor encryptor,
                    ApplicationEventPublisher events, Clock clock) {
        this.merchants = merchants;
        this.users = users;
        this.encryptor = encryptor;
        this.events = events;
        this.clock = clock;
    }

    MerchantDtos.MerchantView apply(String userId, MerchantDtos.ApplyRequest in) {
        UserView owner = users.require(userId);
        if (!owner.emailVerified()) {
            throw ApiException.unprocessable("email_not_verified", "Verify your email before applying for API access.");
        }
        String webhook = in.webhookUrl() == null || in.webhookUrl().isBlank() ? null
                : Urls.requireHttpUrl(in.webhookUrl(), "webhookUrl");
        Merchant merchant = merchants.save(new Merchant(Ids.newId("mrc"), owner.id(), owner.fullName(), owner.email(),
                in.name().trim(), Urls.requireHttpUrl(in.website(), "website"),
                Urls.requireHttpUrl(in.callbackUrl(), "callbackUrl"), webhook, clock.instant()));
        events.publishEvent(new MerchantApplied(merchant.getId(), merchant.getName(), owner.fullName(), owner.email(),
                in.website()));
        return merchant.toView();
    }

    @Transactional(readOnly = true)
    List<MerchantDtos.MerchantView> mine(String userId) {
        return merchants.findByOwnerUserIdOrderByCreatedAtDesc(userId).stream().map(Merchant::toView).toList();
    }

    MerchantDtos.MerchantView update(String userId, String merchantId, MerchantDtos.UpdateRequest in) {
        Merchant merchant = owned(userId, merchantId);
        merchant.update(
                in.website() == null ? null : Urls.requireHttpUrl(in.website(), "website"),
                in.callbackUrl() == null ? null : Urls.requireHttpUrl(in.callbackUrl(), "callbackUrl"),
                in.webhookUrl() == null ? null
                        : in.webhookUrl().isBlank() ? "" : Urls.requireHttpUrl(in.webhookUrl(), "webhookUrl"));
        return merchant.toView();
    }

    /** Generates (or rotates) the key pair + webhook secret. Secrets are returned only here. */
    MerchantDtos.ApiKeys generateKeys(String userId, String merchantId) {
        Merchant merchant = owned(userId, merchantId);
        if (!merchant.isActive()) {
            throw ApiException.unprocessable("merchant_not_active", "API keys can be generated once an admin approves "
                    + "your application.");
        }
        return issueKeys(merchant, "pk_test_" + Ids.random(24), "sk_test_" + Ids.random(40),
                "whsec_" + Ids.random(32));
    }

    MerchantDtos.ApiKeys issueKeys(Merchant merchant, String apiKey, String apiSecret, String webhookSecret) {
        merchant.setKeys(apiKey, Hashing.sha256Hex(apiSecret), encryptor.encrypt(webhookSecret), clock.instant());
        return new MerchantDtos.ApiKeys(apiKey, apiSecret, webhookSecret);
    }

    @Transactional(readOnly = true)
    List<MerchantDtos.MerchantView> all(MerchantStatus status) {
        var list = status == null ? merchants.findAllByOrderByCreatedAtDesc()
                : merchants.findByStatusOrderByCreatedAtDesc(status);
        return list.stream().map(Merchant::toView).toList();
    }

    MerchantDtos.MerchantView decide(String merchantId, MerchantDtos.Decision requested, String note) {
        MerchantStatus decision = switch (requested) {
            case APPROVED -> MerchantStatus.ACTIVE;
            case REJECTED -> MerchantStatus.REJECTED;
            case SUSPENDED -> MerchantStatus.SUSPENDED;
        };
        Merchant merchant = require(merchantId);
        String trimmed = note == null || note.isBlank() ? null : note.trim();
        switch (decision) {
            case ACTIVE -> {
                if (merchant.getStatus() == MerchantStatus.ACTIVE) {
                    throw ApiException.conflict("merchant_already_active", "Merchant is already active.");
                }
            }
            case REJECTED, SUSPENDED -> {
                if (trimmed == null || trimmed.length() < 5) {
                    throw ApiException.unprocessable("note_required", "A reason (min 5 characters) is required.");
                }
                if (decision == MerchantStatus.REJECTED && merchant.getStatus() != MerchantStatus.PENDING) {
                    throw ApiException.conflict("merchant_not_pending", "Only pending applications can be rejected.");
                }
                if (decision == MerchantStatus.SUSPENDED && merchant.getStatus() != MerchantStatus.ACTIVE) {
                    throw ApiException.conflict("merchant_not_active", "Only active merchants can be suspended.");
                }
            }
            default -> throw new IllegalStateException();
        }
        merchant.decide(decision, trimmed, clock.instant());
        events.publishEvent(new MerchantStatusChanged(merchant.getId(), merchant.getName(), merchant.getOwnerUserId(),
                merchant.getOwnerName(), merchant.getOwnerEmail(), decision.name(), trimmed));
        return merchant.toView();
    }

    @Transactional(readOnly = true)
    Merchant require(String merchantId) {
        return merchants.findById(merchantId)
                .orElseThrow(() -> ApiException.notFound("merchant_not_found", "Merchant not found."));
    }

    @Transactional(readOnly = true)
    String webhookSecret(Merchant merchant) {
        return encryptor.decrypt(merchant.getWebhookSecretEnc());
    }

    private Merchant owned(String userId, String merchantId) {
        Merchant merchant = require(merchantId);
        if (!merchant.getOwnerUserId().equals(userId)) {
            throw ApiException.notFound("merchant_not_found", "Merchant not found.");
        }
        return merchant;
    }

    /* ------------------------------------------------ ApiKeyAuthenticator */

    @Override
    @Transactional(readOnly = true)
    public Optional<MerchantPrincipal> authenticate(String apiKey, String apiSecret) {
        if (apiKey == null || apiSecret == null) {
            return Optional.empty();
        }
        return merchants.findByApiKey(apiKey)
                .filter(Merchant::isActive)
                .filter(m -> Hashing.constantTimeEquals(m.getApiSecretHash(), Hashing.sha256Hex(apiSecret)))
                .map(m -> new MerchantPrincipal(m.getId(), m.getName()));
    }

    Instant now() {
        return clock.instant();
    }
}
