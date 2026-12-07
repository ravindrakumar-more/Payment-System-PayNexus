package com.paynexus.gateway;

import java.math.BigDecimal;
import java.time.Instant;

import com.paynexus.onboarding.PaymentMethodType;

/** A payment attempt (a "transaction" in the UI). {@code id} and {@code paymentId} are the same value. */
public record PaymentView(String id, String paymentId, String sessionId, String userId, String merchantId,
                          String merchantName, String orderId, String description, BigDecimal amount,
                          BigDecimal refundedAmount, String currency, String instrumentId, String instrumentLabel,
                          PaymentMethodType type, String status, String failureReason, Instant createdAt) {
}
