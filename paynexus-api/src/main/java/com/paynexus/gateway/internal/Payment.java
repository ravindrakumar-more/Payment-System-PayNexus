package com.paynexus.gateway.internal;

import java.math.BigDecimal;
import java.time.Instant;

import com.paynexus.gateway.PaymentView;
import com.paynexus.onboarding.PaymentMethodType;
import com.paynexus.shared.jpa.AssignedIdEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "payments")
class Payment extends AssignedIdEntity {

    static final String SUCCESS = "SUCCESS";
    static final String FAILED = "FAILED";
    static final String REFUNDED = "REFUNDED";
    static final String PARTIALLY_REFUNDED = "PARTIALLY_REFUNDED";

    @Id
    private String id;
    private String sessionId;
    private String merchantId;
    private String merchantName;
    private String userId;
    private String orderId;
    private String description;
    private BigDecimal amount;
    private BigDecimal refundedAmount;
    private String currency;
    private String instrumentId;
    private String instrumentLabel;
    @Enumerated(EnumType.STRING)
    private PaymentMethodType type;
    private String status;
    private String failureReason;
    private Instant createdAt;
    private Instant updatedAt;
    @Version
    private long version;

    protected Payment() {
    }

    Payment(String id, CheckoutSession session, String merchantName, String userId, String instrumentId,
            String instrumentLabel, PaymentMethodType type, String status, String failureReason, Instant now) {
        this.id = id;
        this.sessionId = session.getId();
        this.merchantId = session.getMerchantId();
        this.merchantName = merchantName;
        this.userId = userId;
        this.orderId = session.getOrderId();
        this.description = session.getDescription();
        this.amount = session.getAmount();
        this.refundedAmount = BigDecimal.ZERO.setScale(2);
        this.currency = session.getCurrency();
        this.instrumentId = instrumentId;
        this.instrumentLabel = instrumentLabel;
        this.type = type;
        this.status = status;
        this.failureReason = failureReason;
        this.createdAt = now;
        this.updatedAt = now;
    }

    BigDecimal refundable() {
        return amount.subtract(refundedAmount);
    }

    void refund(BigDecimal value, Instant now) {
        this.refundedAmount = refundedAmount.add(value);
        this.status = refundedAmount.compareTo(amount) >= 0 ? REFUNDED : PARTIALLY_REFUNDED;
        this.updatedAt = now;
    }

    boolean isRefundable() {
        return SUCCESS.equals(status) || PARTIALLY_REFUNDED.equals(status);
    }

    PaymentView toView() {
        return new PaymentView(id, id, sessionId, userId, merchantId, merchantName, orderId, description, amount,
                refundedAmount, currency, instrumentId, instrumentLabel, type, status, failureReason, createdAt);
    }

    @Override
    public String getId() {
        return id;
    }

    String getSessionId() {
        return sessionId;
    }

    String getMerchantId() {
        return merchantId;
    }

    String getMerchantName() {
        return merchantName;
    }

    String getUserId() {
        return userId;
    }

    String getOrderId() {
        return orderId;
    }

    BigDecimal getAmount() {
        return amount;
    }

    String getStatus() {
        return status;
    }

    String getFailureReason() {
        return failureReason;
    }

    String getCurrency() {
        return currency;
    }

    String getInstrumentLabel() {
        return instrumentLabel;
    }

    Instant getCreatedAt() {
        return createdAt;
    }
}
