package com.paynexus.onboarding;

public record PaymentMethodRejected(String requestId, String userId, String userName, String userEmail,
                                    PaymentMethodType type, String methodSummary, String reason) {
}
