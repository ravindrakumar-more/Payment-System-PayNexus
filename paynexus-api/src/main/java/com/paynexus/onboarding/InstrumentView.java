package com.paynexus.onboarding;

import java.math.BigDecimal;
import java.time.Instant;

/** An approved, payable payment instrument. Never contains raw card data. */
public record InstrumentView(String id, String requestId, String userId, PaymentMethodType type, String displayLabel,
                             String bankName, BigDecimal dailyLimit, String status, Instant approvedAt) {

    public boolean isActive() {
        return "ACTIVE".equals(status);
    }
}
