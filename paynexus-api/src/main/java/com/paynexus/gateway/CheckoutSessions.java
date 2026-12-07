package com.paynexus.gateway;

import java.util.Optional;

/**
 * In-process gateway API (used by the demo store, which plays the role of a merchant backend).
 * External merchants use the equivalent HTTP endpoints under {@code /gateway/v1}.
 */
public interface CheckoutSessions {

    SessionView create(String merchantId, CreateSessionCommand command, String idempotencyKey);

    boolean verifyCallbackSignature(String merchantId, String sessionId, String paymentId, String orderId,
                                    String status, String signature);

    Optional<PaymentView> findPayment(String merchantId, String paymentId);
}
