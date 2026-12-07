package com.paynexus.onboarding;

import java.math.BigDecimal;

public record PaymentMethodApproved(String requestId, String instrumentId, String userId, String userName,
                                    String userEmail, PaymentMethodType type, String methodSummary,
                                    BigDecimal dailyLimit, String adminNote) {
}
