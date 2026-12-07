package com.paynexus.identity.internal;

import java.time.Instant;

import com.paynexus.identity.Role;
import com.paynexus.identity.UserView;
import jakarta.persistence.Column;
import com.paynexus.shared.jpa.AssignedIdEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "users")
class User extends AssignedIdEntity {

    @Id
    private String id;
    private String fullName;
    @Column(unique = true)
    private String email;
    private String phone;
    private String passwordHash;
    @Enumerated(EnumType.STRING)
    private Role role;
    private boolean emailVerified;
    private boolean active;
    /** SHA-256 of the one-time verification token (the raw token is only ever emailed). */
    private String verificationTokenHash;
    private Instant verificationExpiresAt;
    private Instant createdAt;
    private Instant updatedAt;
    @Version
    private long version;

    protected User() {
    }

    User(String id, String fullName, String email, String phone, String passwordHash, Role role, Instant now) {
        this.id = id;
        this.fullName = fullName;
        this.email = email;
        this.phone = phone;
        this.passwordHash = passwordHash;
        this.role = role;
        this.active = true;
        this.createdAt = now;
        this.updatedAt = now;
    }

    UserView toView() {
        return new UserView(id, fullName, email, phone, role, emailVerified, active, createdAt);
    }

    void markVerified(Instant now) {
        this.emailVerified = true;
        this.verificationTokenHash = null;
        this.verificationExpiresAt = null;
        this.updatedAt = now;
    }

    void newVerificationToken(String tokenHash, Instant expiresAt, Instant now) {
        this.verificationTokenHash = tokenHash;
        this.verificationExpiresAt = expiresAt;
        this.updatedAt = now;
    }

    void setActive(boolean active, Instant now) {
        this.active = active;
        this.updatedAt = now;
    }

    @Override
    public String getId() {
        return id;
    }

    String getFullName() {
        return fullName;
    }

    String getEmail() {
        return email;
    }

    String getPasswordHash() {
        return passwordHash;
    }

    Role getRole() {
        return role;
    }

    boolean isEmailVerified() {
        return emailVerified;
    }

    boolean isActive() {
        return active;
    }

    Instant getVerificationExpiresAt() {
        return verificationExpiresAt;
    }
}
