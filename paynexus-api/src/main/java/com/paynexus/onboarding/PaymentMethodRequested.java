package com.paynexus.onboarding;

import java.math.BigDecimal;

public record PaymentMethodRequested(String requestId, String userId, String userName, String userEmail,
                                     PaymentMethodType type, String methodSummary, BigDecimal dailyLimit) {
}
