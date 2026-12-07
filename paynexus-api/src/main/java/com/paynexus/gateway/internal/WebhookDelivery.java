package com.paynexus.gateway.internal;

import java.time.Instant;

import com.paynexus.shared.jpa.AssignedIdEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Transactional outbox row for a merchant webhook; the dispatcher delivers and retries it. */
@Entity
@Table(name = "webhook_deliveries")
class WebhookDelivery extends AssignedIdEntity {

    static final String PENDING = "PENDING";
    static final String DELIVERED = "DELIVERED";
    static final String FAILED = "FAILED";

    @Id
    private String id;
    private String merchantId;
    private String event;
    private String url;
    private String payload;
    private String status;
    private int attempts;
    private Instant nextAttemptAt;
    private Integer lastStatusCode;
    private String lastError;
    private Instant createdAt;
    private Instant deliveredAt;

    protected WebhookDelivery() {
    }

    WebhookDelivery(String id, String merchantId, String event, String url, String payload, Instant now) {
        this.id = id;
        this.merchantId = merchantId;
        this.event = event;
        this.url = url;
        this.payload = payload;
        this.status = PENDING;
        this.nextAttemptAt = now;
        this.createdAt = now;
    }

    void delivered(int statusCode, Instant now) {
        this.attempts++;
        this.status = DELIVERED;
        this.lastStatusCode = statusCode;
        this.lastError = null;
        this.deliveredAt = now;
    }

    void failed(Integer statusCode, String error, int maxAttempts, Instant nextAttempt) {
        this.attempts++;
        this.lastStatusCode = statusCode;
        this.lastError = error == null ? null : error.substring(0, Math.min(error.length(), 500));
        if (attempts >= maxAttempts) {
            this.status = FAILED;
        } else {
            this.nextAttemptAt = nextAttempt;
        }
    }

    WebhookService.DeliveryView toView() {
        return new WebhookService.DeliveryView(id, event, url, status, attempts, lastStatusCode, lastError,
                createdAt, deliveredAt, PENDING.equals(status) ? nextAttemptAt : null);
    }

    @Override
    public String getId() {
        return id;
    }

    String getMerchantId() {
        return merchantId;
    }

    String getEvent() {
        return event;
    }

    String getUrl() {
        return url;
    }

    String getPayload() {
        return payload;
    }

    int getAttempts() {
        return attempts;
    }
}
