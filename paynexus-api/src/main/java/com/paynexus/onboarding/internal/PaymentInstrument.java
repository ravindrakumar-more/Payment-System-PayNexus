package com.paynexus.onboarding.internal;

import java.math.BigDecimal;
import java.time.Instant;

import com.paynexus.onboarding.InstrumentView;
import com.paynexus.onboarding.PaymentMethodType;
import com.paynexus.shared.jpa.AssignedIdEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "payment_instruments")
class PaymentInstrument extends AssignedIdEntity {

    @Id
    private String id;
    private String requestId;
    private String userId;
    @Enumerated(EnumType.STRING)
    private PaymentMethodType type;
    private String displayLabel;
    private String bankName;
    private BigDecimal dailyLimit;
    private String status;
    private Instant approvedAt;

    protected PaymentInstrument() {
    }

    PaymentInstrument(String id, PaymentMethodRequest request, Instant now) {
        this.id = id;
        this.requestId = request.getId();
        this.userId = request.getUserId();
        this.type = request.getType();
        this.displayLabel = request.displayLabel();
        this.bankName = request.getBankName();
        this.dailyLimit = request.getDailyLimit();
        this.status = "ACTIVE";
        this.approvedAt = now;
    }

    InstrumentView toView() {
        return new InstrumentView(id, requestId, userId, type, displayLabel, bankName, dailyLimit, status, approvedAt);
    }

    @Override
    public String getId() {
        return id;
    }
}
