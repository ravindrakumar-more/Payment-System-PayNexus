package com.paynexus.gateway;

import java.math.BigDecimal;
import java.time.Instant;

/** Published for every payment attempt outcome (SUCCESS or FAILED). */
public record PaymentCompleted(String paymentId, String sessionId, String merchantId, String merchantName,
                               String orderId, String userId, BigDecimal amount, String currency,
                               String instrumentLabel, String status, String failureReason, Instant createdAt) {

    public boolean succeeded() {
        return "SUCCESS".equals(status);
    }
}
