package com.paynexus.gateway.internal;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import com.paynexus.gateway.CheckoutSessions;
import com.paynexus.gateway.CreateSessionCommand;
import com.paynexus.gateway.PaymentCompleted;
import com.paynexus.gateway.PaymentView;
import com.paynexus.gateway.RefundProcessed;
import com.paynexus.gateway.SessionView;
import com.paynexus.onboarding.InstrumentCatalog;
import com.paynexus.onboarding.InstrumentView;
import com.paynexus.shared.Ids;
import com.paynexus.shared.config.PaynexusProperties;
import com.paynexus.shared.crypto.Hashing;
import com.paynexus.shared.error.ApiException;
import com.paynexus.wallet.LedgerReason;
import com.paynexus.wallet.WalletOperations;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** Checkout sessions, payment processing and refunds. */
@Service
@Transactional
class GatewayService implements CheckoutSessions {

    static final String MSG_DECLINED = "Payment declined by issuing bank";
    static final String MSG_LIMIT = "Daily limit exceeded for this payment method";
    static final String MSG_FUNDS = "Insufficient wallet balance";

    private final CheckoutSessionRepository sessions;
    private final PaymentRepository payments;
    private final RefundRepository refunds;
    private final MerchantService merchants;
    private final WebhookService webhooks;
    private final InstrumentCatalog instruments;
    private final WalletOperations wallets;
    private final ApplicationEventPublisher events;
    private final GatewayProperties properties;
    private final PaynexusProperties platform;
    private final JsonMapper json;
    private final Clock clock;

    GatewayService(CheckoutSessionRepository sessions, PaymentRepository payments, RefundRepository refunds,
                   MerchantService merchants, WebhookService webhooks, InstrumentCatalog instruments,
                   WalletOperations wallets, ApplicationEventPublisher events, GatewayProperties properties,
                   PaynexusProperties platform, JsonMapper json, Clock clock) {
        this.sessions = sessions;
        this.payments = payments;
        this.refunds = refunds;
        this.merchants = merchants;
        this.webhooks = webhooks;
        this.instruments = instruments;
        this.wallets = wallets;
        this.events = events;
        this.properties = properties;
        this.platform = platform;
        this.json = json;
        this.clock = clock;
    }

    /* =============================================== merchant: sessions */

    @Override
    public SessionView create(String merchantId, CreateSessionCommand cmd, String idempotencyKey) {
        Merchant merchant = activeMerchant(merchantId);
        String key = idempotencyKey == null || idempotencyKey.isBlank() ? null : idempotencyKey.trim();
        if (key != null) {
            Optional<CheckoutSession> replay = sessions.findByMerchantIdAndIdempotencyKey(merchantId, key);
            if (replay.isPresent()) {
                return toView(replay.get());
            }
        }
        if (sessions.existsByMerchantIdAndOrderId(merchantId, cmd.orderId())) {
            throw ApiException.conflict("duplicate_order", "A checkout session already exists for order "
                    + cmd.orderId() + ".");
        }
        String callback = resolveCallback(merchant, cmd.callbackUrl());
        Instant now = clock.instant();
        CheckoutSession session = sessions.save(new CheckoutSession(Ids.newId("cks"), merchantId, cmd.orderId(),
                cmd.amount().setScale(2, RoundingMode.UNNECESSARY), "INR", cmd.description().trim(),
                cmd.customerEmail(), callback, cmd.metadata() == null ? null : json.writeValueAsString(cmd.metadata()),
                key, now, now.plus(properties.sessionTtl())));
        return toView(session);
    }

    @Transactional(readOnly = true)
    SessionView getForMerchant(String merchantId, String sessionId) {
        return toView(ownedSession(merchantId, sessionId));
    }

    private String resolveCallback(Merchant merchant, String requested) {
        if (requested == null || requested.isBlank()) {
            return merchant.getCallbackUrl();
        }
        String url;
        try {
            url = Urls.requireHttpUrl(requested, "callbackUrl");
        } catch (ApiException e) {
            throw ApiException.unprocessable("invalid_callback_url", e.getMessage());
        }
        if (!Urls.host(url).equals(Urls.host(merchant.getCallbackUrl()))) {
            throw ApiException.unprocessable("invalid_callback_url",
                    "callbackUrl must be on the same host as your registered callback URL ("
                            + Urls.host(merchant.getCallbackUrl()) + ").");
        }
        return url;
    }

    /* =============================================== hosted checkout */

    @Transactional(readOnly = true)
    GatewayDtos.HostedSession hosted(String sessionId) {
        CheckoutSession s = session(sessionId);
        Merchant merchant = merchants.require(s.getMerchantId());
        return new GatewayDtos.HostedSession(s.getId(), merchant.getId(), merchant.getName(), s.getAmount(),
                s.getCurrency(), s.getOrderId(), s.getDescription(), s.effectiveStatus(clock.instant()),
                s.getExpiresAt());
    }

    @Transactional(readOnly = true)
    GatewayDtos.HostedInstruments hostedInstruments(String userId) {
        return new GatewayDtos.HostedInstruments(instruments.activeForUser(userId), wallets.balance(userId));
    }

    /**
     * Processes a payment attempt. Business declines (issuer decline, daily limit, insufficient funds) are
     * recorded as FAILED payments and returned with {@code redirectUrl = null} so the customer can retry with
     * another method; request errors (wrong instrument, closed session) are thrown as 4xx.
     */
    GatewayDtos.PayResult pay(String userId, String sessionId, String instrumentId) {
        CheckoutSession session = sessions.lockById(sessionId)
                .orElseThrow(() -> ApiException.notFound("session_not_found", "Checkout session not found."));
        Instant now = clock.instant();
        requireOpen(session, now);
        Merchant merchant = activeMerchant(session.getMerchantId());

        InstrumentView instrument = instruments.find(instrumentId)
                .filter(i -> i.userId().equals(userId))
                .orElseThrow(() -> ApiException.notFound("instrument_not_found", "Payment method not found."));
        if (!instrument.isActive()) {
            throw ApiException.unprocessable("instrument_inactive", "This payment method is not active.");
        }

        String paymentId = Ids.newId("pay");
        String failure = decide(userId, session, instrument, paymentId, now);
        Payment payment = payments.save(new Payment(paymentId, session, merchant.getName(), userId, instrument.id(),
                instrument.displayLabel(), instrument.type(), failure == null ? Payment.SUCCESS : Payment.FAILED,
                failure, now));

        String redirect = null;
        if (failure == null) {
            session.complete(paymentId, now);
            redirect = CallbackSigner.redirectUrl(session.getCallbackUrl(), merchants.webhookSecret(merchant),
                    session.getId(), paymentId, session.getOrderId(), Payment.SUCCESS);
        }
        events.publishEvent(new PaymentCompleted(payment.getId(), session.getId(), merchant.getId(),
                merchant.getName(), session.getOrderId(), userId, payment.getAmount(), payment.getCurrency(),
                payment.getInstrumentLabel(), payment.getStatus(), failure, now));
        webhooks.enqueue(merchant, failure == null ? "payment.success" : "payment.failed", paymentData(payment));
        return new GatewayDtos.PayResult(payment.toView(), redirect);
    }

    /** Returns null on success (wallet debited) or the failure reason. */
    private String decide(String userId, CheckoutSession session, InstrumentView instrument, String paymentId,
                          Instant now) {
        BigDecimal amount = session.getAmount();
        String suffix = properties.declineAmountSuffix();
        if (suffix != null && !suffix.isBlank()
                && amount.setScale(0, RoundingMode.DOWN).toPlainString().endsWith(suffix)) {
            return MSG_DECLINED;
        }
        Instant startOfDay = LocalDate.ofInstant(now, properties.dailyLimitZone())
                .atStartOfDay(properties.dailyLimitZone()).toInstant();
        if (payments.spentSince(instrument.id(), startOfDay).add(amount).compareTo(instrument.dailyLimit()) > 0) {
            return MSG_LIMIT;
        }
        String description = "Payment to " + merchants.require(session.getMerchantId()).getName()
                + " · " + session.getOrderId();
        return wallets.tryDebit(userId, amount, LedgerReason.PAYMENT, paymentId, description).isPresent()
                ? null : MSG_FUNDS;
    }

    /** Sends the customer back to the merchant after a failure or a cancel. */
    GatewayDtos.ReturnResult returnToMerchant(String userId, String sessionId, String status) {
        CheckoutSession session = sessions.lockById(sessionId)
                .orElseThrow(() -> ApiException.notFound("session_not_found", "Checkout session not found."));
        Instant now = clock.instant();
        Merchant merchant = merchants.require(session.getMerchantId());
        String paymentId = null;
        if ("CANCELLED".equals(status)) {
            if (CheckoutSession.CREATED.equals(session.effectiveStatus(now))) {
                session.close(CheckoutSession.CANCELLED, now);
            }
        } else {
            paymentId = payments.findFirstBySessionIdAndStatusOrderByCreatedAtDesc(sessionId, Payment.FAILED)
                    .filter(p -> p.getUserId().equals(userId))
                    .map(Payment::getId).orElse(null);
        }
        String secret = merchants.webhookSecret(merchant);
        String url = secret == null ? session.getCallbackUrl()
                : CallbackSigner.redirectUrl(session.getCallbackUrl(), secret, session.getId(), paymentId,
                session.getOrderId(), status);
        return new GatewayDtos.ReturnResult(url);
    }

    private void requireOpen(CheckoutSession session, Instant now) {
        switch (session.effectiveStatus(now)) {
            case CheckoutSession.CREATED -> {
            }
            case CheckoutSession.EXPIRED -> {
                session.close(CheckoutSession.EXPIRED, now);
                throw ApiException.unprocessable("session_expired", "This checkout session has expired.");
            }
            case CheckoutSession.COMPLETED ->
                    throw ApiException.conflict("session_completed", "This order has already been paid.");
            default -> throw ApiException.unprocessable("session_closed", "This checkout session is closed.");
        }
    }

    /* =============================================== merchant: payments + refunds */

    @Transactional(readOnly = true)
    PaymentView paymentForMerchant(String merchantId, String paymentId) {
        return ownedPayment(merchantId, paymentId).toView();
    }

    @Transactional(readOnly = true)
    List<PaymentView> paymentsByOrder(String merchantId, String orderId) {
        return payments.findByMerchantIdAndOrderIdOrderByCreatedAtDesc(merchantId, orderId).stream()
                .map(Payment::toView).toList();
    }

    GatewayDtos.RefundView refund(String merchantId, String paymentId, GatewayDtos.RefundRequest req,
                                  String idempotencyKey) {
        ownedPayment(merchantId, paymentId);
        Payment payment = payments.lockById(paymentId).orElseThrow();
        String key = idempotencyKey == null || idempotencyKey.isBlank() ? null : idempotencyKey.trim();
        if (key != null) {
            Optional<Refund> replay = refunds.findByPaymentIdAndIdempotencyKey(paymentId, key);
            if (replay.isPresent()) {
                return replay.get().toView();
            }
        }
        if (!payment.isRefundable()) {
            throw ApiException.unprocessable("payment_not_refundable", "Only successful payments can be refunded.");
        }
        BigDecimal amount = req.amount() == null ? payment.refundable() : req.amount().setScale(2, RoundingMode.HALF_UP);
        if (amount.compareTo(payment.refundable()) > 0) {
            throw ApiException.unprocessable("refund_exceeds_amount",
                    "Refund exceeds the refundable amount (₹" + payment.refundable() + ").");
        }
        Instant now = clock.instant();
        Refund refund = refunds.save(new Refund(Ids.newId("rfd"), payment, amount, req.reason().trim(), key, now));
        payment.refund(amount, now);
        wallets.credit(payment.getUserId(), amount, LedgerReason.REFUND, payment.getId(),
                "Refund from " + payment.getMerchantName() + " · " + payment.getOrderId());
        GatewayDtos.RefundView view = refund.toView();
        events.publishEvent(new RefundProcessed(view.id(), payment.getId(), payment.getUserId(),
                payment.getMerchantName(), payment.getOrderId(), amount, view.reason()));
        Map<String, Object> data = paymentData(payment);
        data.put("refundId", view.id());
        data.put("refundAmount", amount);
        webhooks.enqueue(merchants.require(merchantId), "refund.processed", data);
        return view;
    }

    @Transactional(readOnly = true)
    List<GatewayDtos.RefundView> refunds(String merchantId, String paymentId) {
        ownedPayment(merchantId, paymentId);
        return refunds.findByPaymentIdOrderByCreatedAtDesc(paymentId).stream().map(Refund::toView).toList();
    }

    /* =============================================== platform: transaction history */

    @Transactional(readOnly = true)
    List<PaymentView> forUser(String userId) {
        return payments.findByUserIdOrderByCreatedAtDesc(userId).stream().map(Payment::toView).toList();
    }

    @Transactional(readOnly = true)
    List<PaymentView> all() {
        return payments.findAllByOrderByCreatedAtDesc().stream().map(Payment::toView).toList();
    }

    /* =============================================== CheckoutSessions API */

    @Override
    @Transactional(readOnly = true)
    public boolean verifyCallbackSignature(String merchantId, String sessionId, String paymentId, String orderId,
                                           String status, String signature) {
        String secret = merchants.webhookSecret(merchants.require(merchantId));
        return secret != null && Hashing.constantTimeEquals(
                CallbackSigner.sign(secret, sessionId, paymentId, orderId, status), signature);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<PaymentView> findPayment(String merchantId, String paymentId) {
        return payments.findById(paymentId).filter(p -> p.getMerchantId().equals(merchantId)).map(Payment::toView);
    }

    /* =============================================== helpers */

    private Merchant activeMerchant(String merchantId) {
        Merchant merchant = merchants.require(merchantId);
        if (!merchant.isActive()) {
            throw ApiException.unprocessable("merchant_inactive", "This merchant is not active.");
        }
        return merchant;
    }

    private CheckoutSession session(String sessionId) {
        return sessions.findById(sessionId)
                .orElseThrow(() -> ApiException.notFound("session_not_found", "Checkout session not found."));
    }

    private CheckoutSession ownedSession(String merchantId, String sessionId) {
        CheckoutSession s = session(sessionId);
        if (!s.getMerchantId().equals(merchantId)) {
            throw ApiException.notFound("session_not_found", "Checkout session not found.");
        }
        return s;
    }

    private Payment ownedPayment(String merchantId, String paymentId) {
        return payments.findById(paymentId).filter(p -> p.getMerchantId().equals(merchantId))
                .orElseThrow(() -> ApiException.notFound("payment_not_found", "Payment not found."));
    }

    private SessionView toView(CheckoutSession s) {
        String checkoutUrl = UriComponentsBuilder.fromUriString(platform.uiBaseUrl()).path("/pay")
                .queryParam("session", s.getId()).toUriString();
        Map<String, String> metadata = s.getMetadataJson() == null ? null
                : json.readValue(s.getMetadataJson(), new TypeReference<Map<String, String>>() {
                });
        return new SessionView(s.getId(), checkoutUrl, s.effectiveStatus(clock.instant()), s.getAmount(),
                s.getCurrency(), s.getOrderId(), s.getDescription(), s.getCallbackUrl(), s.getPaymentId(), metadata,
                s.getExpiresAt(), s.getCreatedAt());
    }

    private static Map<String, Object> paymentData(Payment p) {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("paymentId", p.getId());
        data.put("sessionId", p.getSessionId());
        data.put("orderId", p.getOrderId());
        data.put("amount", p.getAmount());
        data.put("currency", p.getCurrency());
        data.put("status", p.getStatus());
        data.put("failureReason", p.getFailureReason());
        return data;
    }
}
