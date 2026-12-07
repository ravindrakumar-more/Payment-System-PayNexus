package com.paynexus.wallet.internal;

import java.math.BigDecimal;
import java.time.Instant;

import com.paynexus.shared.jpa.AssignedIdEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "fund_requests")
class FundRequest extends AssignedIdEntity {

    enum Status { PENDING, APPROVED, REJECTED }

    @Id
    private String id;
    private String userId;
    private String userName;
    private String userEmail;
    private BigDecimal amount;
    private String reason;
    @Enumerated(EnumType.STRING)
    private Status status;
    private boolean autoApproved;
    private String adminNote;
    private Instant requestedAt;
    /** When the auto-approval job will approve it (null when auto-approval is disabled). */
    private Instant autoApproveAt;
    private Instant decidedAt;
    private String decidedBy;
    @Version
    private long version;

    protected FundRequest() {
    }

    FundRequest(String id, String userId, String userName, String userEmail, BigDecimal amount, String reason,
                Instant now, Instant autoApproveAt) {
        this.id = id;
        this.userId = userId;
        this.userName = userName;
        this.userEmail = userEmail;
        this.amount = amount;
        this.reason = reason;
        this.status = Status.PENDING;
        this.requestedAt = now;
        this.autoApproveAt = autoApproveAt;
    }

    void decide(Status decision, String note, String decidedBy, boolean auto, Instant now) {
        this.status = decision;
        this.adminNote = note;
        this.decidedBy = decidedBy;
        this.autoApproved = auto;
        this.decidedAt = now;
    }

    WalletDtos.FundRequestView toView() {
        return new WalletDtos.FundRequestView(id, userId, userName, userEmail, amount, reason, status, autoApproved,
                adminNote, requestedAt, status == Status.PENDING ? autoApproveAt : null, decidedAt, decidedBy);
    }

    @Override
    public String getId() {
        return id;
    }

    String getUserId() {
        return userId;
    }

    BigDecimal getAmount() {
        return amount;
    }

    Status getStatus() {
        return status;
    }

    Instant getAutoApproveAt() {
        return autoApproveAt;
    }
}
