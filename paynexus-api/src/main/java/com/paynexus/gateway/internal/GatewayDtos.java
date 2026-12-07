package com.paynexus.gateway.internal;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import com.paynexus.gateway.PaymentView;
import com.paynexus.onboarding.InstrumentView;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

final class GatewayDtos {

    private GatewayDtos() {
    }

    /** What the hosted checkout page shows before sign-in (no customer data). */
    record HostedSession(String id, String merchantId, String merchantName, BigDecimal amount, String currency,
                         String orderId, String description, String status, Instant expiresAt) {
    }

    record HostedInstruments(List<InstrumentView> instruments, BigDecimal walletBalance) {
    }

    record PayRequest(@NotBlank String instrumentId) {
    }

    record PayResult(PaymentView payment, String redirectUrl) {
    }

    record ReturnRequest(@NotBlank @Pattern(regexp = "FAILED|CANCELLED") String status) {
    }

    record ReturnResult(String redirectUrl) {
    }

    record RefundRequest(@DecimalMin("0.01") @Digits(integer = 7, fraction = 2) BigDecimal amount,
                         @NotBlank @Size(max = 200) String reason) {
    }

    record RefundView(String id, String paymentId, BigDecimal amount, String reason, String status, Instant createdAt) {
    }
}
