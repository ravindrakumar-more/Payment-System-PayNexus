package com.paynexus.onboarding.internal;

import java.math.BigDecimal;
import java.time.Instant;

import com.paynexus.onboarding.PaymentMethodType;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

final class OnboardingDtos {

    private OnboardingDtos() {
    }

    record CreateRequest(
            @NotNull PaymentMethodType type,
            @Size(max = 80) String cardHolderName,
            String cardNumber,
            String expiryMonth,
            String expiryYear,
            String cvv,
            @Size(max = 80) String upiId,
            @Size(max = 80) String bankName,
            @NotNull @DecimalMin("500") @DecimalMax("1000000") BigDecimal dailyLimit) {
    }

    record RequestView(String id, String userId, String userName, String userEmail, PaymentMethodType type,
                       String cardHolderName, String cardLast4, String cardNumberMasked, String expiryMonth,
                       String expiryYear, String upiId, String bankName, BigDecimal dailyLimit,
                       RequestStatus status, String adminNote, boolean autoApproved, Instant requestedAt,
                       Instant decidedAt, String decidedBy) {
    }

    record DecisionRequest(@NotNull RequestStatus decision, @Size(max = 500) String adminNote) {
    }
}
