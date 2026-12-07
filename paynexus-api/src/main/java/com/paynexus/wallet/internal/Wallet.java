package com.paynexus.wallet.internal;

import java.math.BigDecimal;
import java.time.Instant;

import com.paynexus.shared.jpa.AssignedIdEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "wallets")
class Wallet extends AssignedIdEntity {

    @Id
    private String id;
    private String userId;
    private BigDecimal balance;
    private boolean initialCreditGranted;
    private Instant createdAt;
    private Instant updatedAt;
    @Version
    private long version;

    protected Wallet() {
    }

    Wallet(String id, String userId, Instant now) {
        this.id = id;
        this.userId = userId;
        this.balance = BigDecimal.ZERO.setScale(2);
        this.createdAt = now;
        this.updatedAt = now;
    }

    void apply(BigDecimal delta, Instant now) {
        this.balance = this.balance.add(delta);
        this.updatedAt = now;
    }

    void markInitialCreditGranted() {
        this.initialCreditGranted = true;
    }

    WalletDtos.WalletView toView() {
        return new WalletDtos.WalletView(id, userId, balance, "INR", initialCreditGranted, updatedAt);
    }

    @Override
    public String getId() {
        return id;
    }

    String getUserId() {
        return userId;
    }

    BigDecimal getBalance() {
        return balance;
    }

    boolean isInitialCreditGranted() {
        return initialCreditGranted;
    }
}
