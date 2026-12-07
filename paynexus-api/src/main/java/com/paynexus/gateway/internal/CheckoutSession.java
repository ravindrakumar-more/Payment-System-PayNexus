package com.paynexus.gateway.internal;

import java.math.BigDecimal;
import java.time.Instant;

import com.paynexus.shared.jpa.AssignedIdEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "checkout_sessions")
class CheckoutSession extends AssignedIdEntity {

    static final String CREATED = "CREATED";
    static final String COMPLETED = "COMPLETED";
    static final String CANCELLED = "CANCELLED";
    static final String EXPIRED = "EXPIRED";

    @Id
    private String id;
    private String merchantId;
    private String orderId;
    private BigDecimal amount;
    private String currency;
    private String description;
    private String customerEmail;
    private String callbackUrl;
    private String metadataJson;
    private String status;
    private String paymentId;
    private String idempotencyKey;
    private Instant expiresAt;
    private Instant createdAt;
    private Instant completedAt;
    @Version
    private long version;

    protected CheckoutSession() {
    }

    CheckoutSession(String id, String merchantId, String orderId, BigDecimal amount, String currency,
                    String description, String customerEmail, String callbackUrl, String metadataJson,
                    String idempotencyKey, Instant now, Instant expiresAt) {
        this.id = id;
        this.merchantId = merchantId;
        this.orderId = orderId;
        this.amount = amount;
        this.currency = currency;
        this.description = description;
        this.customerEmail = customerEmail;
        this.callbackUrl = callbackUrl;
        this.metadataJson = metadataJson;
        this.idempotencyKey = idempotencyKey;
        this.status = CREATED;
        this.createdAt = now;
        this.expiresAt = expiresAt;
    }

    /** Status as of {@code now}: an unpaid session past its expiry reads as EXPIRED. */
    String effectiveStatus(Instant now) {
        return CREATED.equals(status) && expiresAt.isBefore(now) ? EXPIRED : status;
    }

    void complete(String paymentId, Instant now) {
        this.status = COMPLETED;
        this.paymentId = paymentId;
        this.completedAt = now;
    }

    void close(String terminalStatus, Instant now) {
        this.status = terminalStatus;
        this.completedAt = now;
    }

    @Override
    public String getId() {
        return id;
    }

    String getMerchantId() {
        return merchantId;
    }

    String getOrderId() {
        return orderId;
    }

    BigDecimal getAmount() {
        return amount;
    }

    String getCurrency() {
        return currency;
    }

    String getDescription() {
        return description;
    }

    String getCallbackUrl() {
        return callbackUrl;
    }

    String getMetadataJson() {
        return metadataJson;
    }

    String getStatus() {
        return status;
    }

    String getPaymentId() {
        return paymentId;
    }

    Instant getExpiresAt() {
        return expiresAt;
    }

    Instant getCreatedAt() {
        return createdAt;
    }
}
