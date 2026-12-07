package com.paynexus.wallet.internal;

import java.math.BigDecimal;
import java.time.Instant;

import com.paynexus.wallet.LedgerReason;
import com.paynexus.shared.jpa.AssignedIdEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "wallet_ledger")
class LedgerEntry extends AssignedIdEntity {

    enum Type { CREDIT, DEBIT }

    @Id
    private String id;
    private String walletId;
    private String userId;
    @Enumerated(EnumType.STRING)
    private Type type;
    private BigDecimal amount;
    private BigDecimal balanceAfter;
    @Enumerated(EnumType.STRING)
    private LedgerReason reason;
    private String reference;
    private String description;
    private Instant createdAt;

    protected LedgerEntry() {
    }

    LedgerEntry(String id, Wallet wallet, Type type, BigDecimal amount, LedgerReason reason, String reference,
                String description, Instant now) {
        this.id = id;
        this.walletId = wallet.getId();
        this.userId = wallet.getUserId();
        this.type = type;
        this.amount = amount;
        this.balanceAfter = wallet.getBalance();
        this.reason = reason;
        this.reference = reference;
        this.description = description;
        this.createdAt = now;
    }

    WalletDtos.LedgerView toView() {
        return new WalletDtos.LedgerView(id, type.name(), amount, balanceAfter, reason, reference, description,
                createdAt);
    }

    @Override
    public String getId() {
        return id;
    }
}
