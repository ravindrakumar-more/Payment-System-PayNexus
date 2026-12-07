package com.paynexus.gateway.internal;

import java.math.BigDecimal;
import java.time.Instant;

import com.paynexus.shared.jpa.AssignedIdEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "refunds")
class Refund extends AssignedIdEntity {

    @Id
    private String id;
    private String paymentId;
    private String merchantId;
    private BigDecimal amount;
    private String reason;
    private String status;
    private String idempotencyKey;
    private Instant createdAt;

    protected Refund() {
    }

    Refund(String id, Payment payment, BigDecimal amount, String reason, String idempotencyKey, Instant now) {
        this.id = id;
        this.paymentId = payment.getId();
        this.merchantId = payment.getMerchantId();
        this.amount = amount;
        this.reason = reason;
        this.status = "PROCESSED";
        this.idempotencyKey = idempotencyKey;
        this.createdAt = now;
    }

    GatewayDtos.RefundView toView() {
        return new GatewayDtos.RefundView(id, paymentId, amount, reason, status, createdAt);
    }

    @Override
    public String getId() {
        return id;
    }
}
