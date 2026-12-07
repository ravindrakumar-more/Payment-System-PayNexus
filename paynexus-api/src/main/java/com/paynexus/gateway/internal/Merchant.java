package com.paynexus.gateway.internal;

import java.time.Instant;

import com.paynexus.shared.jpa.AssignedIdEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "merchants")
class Merchant extends AssignedIdEntity {

    @Id
    private String id;
    private String ownerUserId;
    private String ownerName;
    private String ownerEmail;
    private String name;
    private String website;
    private String callbackUrl;
    private String webhookUrl;
    @Enumerated(EnumType.STRING)
    private MerchantStatus status;
    private String apiKey;
    /** SHA-256 of the API secret (high-entropy random value, so a fast hash is appropriate). */
    private String apiSecretHash;
    /** AES-GCM encrypted: needed in clear to sign callbacks and webhooks. */
    private String webhookSecretEnc;
    private Instant keysGeneratedAt;
    private String adminNote;
    private Instant createdAt;
    private Instant decidedAt;
    @Version
    private long version;

    protected Merchant() {
    }

    Merchant(String id, String ownerUserId, String ownerName, String ownerEmail, String name, String website,
             String callbackUrl, String webhookUrl, Instant now) {
        this.id = id;
        this.ownerUserId = ownerUserId;
        this.ownerName = ownerName;
        this.ownerEmail = ownerEmail;
        this.name = name;
        this.website = website;
        this.callbackUrl = callbackUrl;
        this.webhookUrl = webhookUrl;
        this.status = MerchantStatus.PENDING;
        this.createdAt = now;
    }

    void decide(MerchantStatus status, String note, Instant now) {
        this.status = status;
        this.adminNote = note;
        this.decidedAt = now;
    }

    void setKeys(String apiKey, String apiSecretHash, String webhookSecretEnc, Instant now) {
        this.apiKey = apiKey;
        this.apiSecretHash = apiSecretHash;
        this.webhookSecretEnc = webhookSecretEnc;
        this.keysGeneratedAt = now;
    }

    void update(String website, String callbackUrl, String webhookUrl) {
        if (website != null) {
            this.website = website;
        }
        if (callbackUrl != null) {
            this.callbackUrl = callbackUrl;
        }
        if (webhookUrl != null) {
            this.webhookUrl = webhookUrl.isBlank() ? null : webhookUrl;
        }
    }

    MerchantDtos.MerchantView toView() {
        return new MerchantDtos.MerchantView(id, ownerUserId, ownerName, ownerEmail, name, website, callbackUrl,
                webhookUrl, status, apiKey, keysGeneratedAt, adminNote, createdAt, decidedAt);
    }

    boolean isActive() {
        return status == MerchantStatus.ACTIVE;
    }

    @Override
    public String getId() {
        return id;
    }

    String getOwnerUserId() {
        return ownerUserId;
    }

    String getOwnerName() {
        return ownerName;
    }

    String getOwnerEmail() {
        return ownerEmail;
    }

    String getName() {
        return name;
    }

    String getCallbackUrl() {
        return callbackUrl;
    }

    String getWebhookUrl() {
        return webhookUrl;
    }

    MerchantStatus getStatus() {
        return status;
    }

    String getApiSecretHash() {
        return apiSecretHash;
    }

    String getWebhookSecretEnc() {
        return webhookSecretEnc;
    }
}
