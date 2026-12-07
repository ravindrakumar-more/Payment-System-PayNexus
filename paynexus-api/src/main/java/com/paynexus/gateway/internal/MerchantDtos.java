package com.paynexus.gateway.internal;

import java.time.Instant;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

final class MerchantDtos {

    private MerchantDtos() {
    }

    record MerchantView(String id, String ownerUserId, String ownerName, String ownerEmail, String name,
                        String website, String callbackUrl, String webhookUrl, MerchantStatus status, String apiKey,
                        Instant keysGeneratedAt, String adminNote, Instant createdAt, Instant decidedAt) {
    }

    record ApplyRequest(@NotBlank @Size(min = 2, max = 80) String name,
                        @NotBlank @Size(max = 300) String website,
                        @NotBlank @Size(max = 500) String callbackUrl,
                        @Size(max = 500) String webhookUrl) {
    }

    record UpdateRequest(@Size(max = 300) String website, @Size(max = 500) String callbackUrl,
                         @Size(max = 500) String webhookUrl) {
    }

    /** Returned exactly once when keys are generated or rotated. */
    record ApiKeys(String apiKey, String apiSecret, String webhookSecret) {
    }

    enum Decision { APPROVED, REJECTED, SUSPENDED }

    record DecisionRequest(@NotNull Decision decision, @Size(max = 500) String adminNote) {
    }
}
