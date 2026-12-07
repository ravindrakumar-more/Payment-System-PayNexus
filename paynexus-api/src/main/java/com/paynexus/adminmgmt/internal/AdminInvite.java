package com.paynexus.adminmgmt.internal;

import java.time.Instant;

import com.paynexus.shared.jpa.AssignedIdEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "admin_invites")
class AdminInvite extends AssignedIdEntity {

    @Id
    private String id;
    private String email;
    private String tokenHash;
    private String invitedByUserId;
    private String invitedByName;
    @Enumerated(EnumType.STRING)
    private InviteStatus status;
    private Instant createdAt;
    private Instant expiresAt;
    private Instant acceptedAt;
    private String acceptedUserId;

    protected AdminInvite() {
    }

    AdminInvite(String id, String email, String tokenHash, String invitedByUserId, String invitedByName,
                Instant now, Instant expiresAt) {
        this.id = id;
        this.email = email;
        this.tokenHash = tokenHash;
        this.invitedByUserId = invitedByUserId;
        this.invitedByName = invitedByName;
        this.status = InviteStatus.PENDING;
        this.createdAt = now;
        this.expiresAt = expiresAt;
    }

    /** Status as seen "now": a pending invite past its expiry reads as EXPIRED. */
    InviteStatus effectiveStatus(Instant now) {
        return status == InviteStatus.PENDING && expiresAt.isBefore(now) ? InviteStatus.EXPIRED : status;
    }

    void accept(String userId, Instant now) {
        this.status = InviteStatus.ACCEPTED;
        this.acceptedUserId = userId;
        this.acceptedAt = now;
    }

    void revoke() {
        this.status = InviteStatus.REVOKED;
    }

    AdminDtos.InviteView toView(Instant now) {
        return new AdminDtos.InviteView(id, email, invitedByName, effectiveStatus(now), createdAt, expiresAt);
    }

    @Override
    public String getId() {
        return id;
    }

    String getEmail() {
        return email;
    }

    String getInvitedByName() {
        return invitedByName;
    }

    Instant getExpiresAt() {
        return expiresAt;
    }
}
