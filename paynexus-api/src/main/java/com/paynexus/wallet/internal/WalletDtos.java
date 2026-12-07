package com.paynexus.wallet.internal;

import java.math.BigDecimal;
import java.time.Instant;

import com.paynexus.wallet.LedgerReason;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

final class WalletDtos {

    private WalletDtos() {
    }

    record WalletView(String id, String userId, BigDecimal balance, String currency, boolean initialCreditGranted,
                      Instant updatedAt) {
    }

    record LedgerView(String id, String type, BigDecimal amount, BigDecimal balanceAfter, LedgerReason reason,
                      String reference, String description, Instant createdAt) {
    }

    record FundRequestView(String id, String userId, String userName, String userEmail, BigDecimal amount,
                           String reason, FundRequest.Status status, boolean autoApproved, String adminNote,
                           Instant requestedAt, Instant autoApproveAt, Instant decidedAt, String decidedBy) {
    }

    record CreateFundRequest(@NotNull @Positive @Digits(integer = 9, fraction = 2) BigDecimal amount,
                             @NotBlank @Size(min = 3, max = 300) String reason) {
    }

    record DecisionRequest(@NotNull FundRequest.Status decision, @Size(max = 500) String adminNote) {
    }
}
