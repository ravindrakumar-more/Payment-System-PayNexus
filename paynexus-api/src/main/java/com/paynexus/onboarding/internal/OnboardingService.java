package com.paynexus.onboarding.internal;

import java.time.Clock;
import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;

import com.paynexus.identity.UserAccounts;
import com.paynexus.identity.UserView;
import com.paynexus.onboarding.InstrumentCatalog;
import com.paynexus.onboarding.InstrumentView;
import com.paynexus.onboarding.PaymentMethodApproved;
import com.paynexus.onboarding.PaymentMethodRejected;
import com.paynexus.onboarding.PaymentMethodRequested;
import com.paynexus.onboarding.PaymentMethodType;
import com.paynexus.shared.Ids;
import com.paynexus.shared.crypto.FieldEncryptor;
import com.paynexus.shared.error.ApiException;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class OnboardingService implements InstrumentCatalog {

    static final String SYSTEM_DECIDER = "System (auto-approval)";
    private static final Pattern UPI = Pattern.compile("^[\\w.\\-]{2,}@[a-zA-Z]{2,}$");

    private final PaymentMethodRequestRepository requests;
    private final PaymentInstrumentRepository instruments;
    private final UserAccounts users;
    private final FieldEncryptor encryptor;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    OnboardingService(PaymentMethodRequestRepository requests, PaymentInstrumentRepository instruments,
                      UserAccounts users, FieldEncryptor encryptor, ApplicationEventPublisher events, Clock clock) {
        this.requests = requests;
        this.instruments = instruments;
        this.users = users;
        this.encryptor = encryptor;
        this.events = events;
        this.clock = clock;
    }

    OnboardingDtos.RequestView create(String userId, OnboardingDtos.CreateRequest in) {
        UserView user = users.require(userId);
        Instant now = clock.instant();
        if (requests.existsByUserIdAndTypeAndStatus(userId, in.type(), RequestStatus.PENDING)) {
            throw ApiException.conflict("duplicate_pending_request",
                    "You already have a pending request for this payment method.");
        }
        String bank = in.bankName() == null || in.bankName().isBlank() ? null : in.bankName().trim();
        PaymentMethodRequest request;
        if (in.type() == PaymentMethodType.UPI) {
            String upi = in.upiId() == null ? "" : in.upiId().trim();
            if (!UPI.matcher(upi).matches()) {
                throw ApiException.badRequest("invalid_upi", "Enter a valid UPI ID, e.g. name@bank.");
            }
            request = PaymentMethodRequest.upi(Ids.newId("req"), userId, user.fullName(), user.email(), upi, bank,
                    in.dailyLimit(), now);
        } else {
            if (!user.emailVerified()) {
                throw ApiException.unprocessable("email_not_verified",
                        "Email verification is required before requesting a card.");
            }
            String pan = CardValidator.digitsOnly(in.cardNumber());
            CardValidator.validate(pan, in.expiryMonth(), in.expiryYear(), in.cvv(), in.cardHolderName(),
                    YearMonth.now(clock.withZone(ZoneOffset.UTC)));
            request = PaymentMethodRequest.card(Ids.newId("req"), userId, user.fullName(), user.email(), in.type(),
                    in.cardHolderName().trim(), encryptor.encrypt(pan), pan.substring(12), CardValidator.brand(pan),
                    in.expiryMonth(), in.expiryYear(), bank, in.dailyLimit(), now);
        }
        requests.save(request);
        events.publishEvent(new PaymentMethodRequested(request.getId(), userId, user.fullName(), user.email(),
                request.getType(), request.summary(), request.getDailyLimit()));
        return request.toView();
    }

    @Transactional(readOnly = true)
    List<OnboardingDtos.RequestView> forUser(String userId) {
        return requests.findByUserIdOrderByRequestedAtDesc(userId).stream().map(PaymentMethodRequest::toView).toList();
    }

    @Transactional(readOnly = true)
    List<OnboardingDtos.RequestView> all(RequestStatus status) {
        var list = status == null ? requests.findAllByOrderByRequestedAtDesc()
                : requests.findByStatusOrderByRequestedAtDesc(status);
        return list.stream().map(PaymentMethodRequest::toView).toList();
    }

    OnboardingDtos.RequestView decide(String requestId, RequestStatus decision, String note, String decidedBy,
                                      boolean auto) {
        PaymentMethodRequest request = requests.findById(requestId)
                .orElseThrow(() -> ApiException.notFound("request_not_found", "Request not found."));
        if (request.getStatus() != RequestStatus.PENDING) {
            throw ApiException.conflict("request_not_pending", "This request has already been decided.");
        }
        String trimmed = note == null || note.isBlank() ? null : note.trim();
        Instant now = clock.instant();
        switch (decision) {
            case APPROVED -> {
                request.decide(RequestStatus.APPROVED, trimmed, decidedBy, auto, now);
                PaymentInstrument instrument = instruments.save(new PaymentInstrument(Ids.newId("ins"), request, now));
                events.publishEvent(new PaymentMethodApproved(request.getId(), instrument.getId(),
                        request.getUserId(), request.getUserName(), request.getUserEmail(), request.getType(),
                        request.summary(), request.getDailyLimit(), trimmed));
            }
            case REJECTED -> {
                if (trimmed == null || trimmed.length() < 5) {
                    throw ApiException.unprocessable("note_required",
                            "A rejection reason (min 5 characters) is required.");
                }
                request.decide(RequestStatus.REJECTED, trimmed, decidedBy, false, now);
                events.publishEvent(new PaymentMethodRejected(request.getId(), request.getUserId(),
                        request.getUserName(), request.getUserEmail(), request.getType(), request.summary(), trimmed));
            }
            default -> throw ApiException.badRequest("invalid_decision", "Decision must be APPROVED or REJECTED.");
        }
        return request.toView();
    }

    @Transactional(readOnly = true)
    List<String> pendingOlderThan(Instant cutoff) {
        return requests.findByStatusAndRequestedAtBefore(RequestStatus.PENDING, cutoff).stream()
                .map(PaymentMethodRequest::getId).toList();
    }

    /* ------------------------------------------------ InstrumentCatalog */

    @Override
    @Transactional(readOnly = true)
    public Optional<InstrumentView> find(String instrumentId) {
        return instruments.findById(instrumentId).map(PaymentInstrument::toView);
    }

    @Override
    @Transactional(readOnly = true)
    public List<InstrumentView> activeForUser(String userId) {
        return instruments.findByUserIdAndStatusOrderByApprovedAtDesc(userId, "ACTIVE").stream()
                .map(PaymentInstrument::toView).toList();
    }
}
