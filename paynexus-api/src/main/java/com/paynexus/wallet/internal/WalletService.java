package com.paynexus.wallet.internal;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import com.paynexus.shared.Ids;
import com.paynexus.shared.error.ApiException;
import com.paynexus.wallet.LedgerReason;
import com.paynexus.wallet.WalletCredited;
import com.paynexus.wallet.WalletOperations;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class WalletService implements WalletOperations {

    private final WalletRepository wallets;
    private final LedgerRepository ledger;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    WalletService(WalletRepository wallets, LedgerRepository ledger, ApplicationEventPublisher events, Clock clock) {
        this.wallets = wallets;
        this.ledger = ledger;
        this.events = events;
        this.clock = clock;
    }

    WalletDtos.WalletView view(String userId) {
        return getOrCreate(userId).toView();
    }

    @Transactional(readOnly = true)
    List<WalletDtos.LedgerView> ledger(String userId) {
        return ledger.findByUserIdOrderByCreatedAtDesc(userId).stream().map(LedgerEntry::toView).toList();
    }

    boolean isActivated(String userId) {
        return wallets.findByUserId(userId).map(Wallet::isInitialCreditGranted).orElse(false);
    }

    /** Grants the one-time initial credit; a no-op if it was already granted. */
    void grantInitialCredit(String userId, BigDecimal amount, String reference) {
        getOrCreate(userId);
        Wallet wallet = wallets.lockByUserId(userId).orElseThrow();
        if (wallet.isInitialCreditGranted()) {
            return;
        }
        wallet.markInitialCreditGranted();
        BigDecimal after = move(wallet, LedgerEntry.Type.CREDIT, amount, LedgerReason.INITIAL_CREDIT, reference,
                "Welcome credit for your first approved payment method");
        events.publishEvent(new WalletCredited(userId, amount, after, LedgerReason.INITIAL_CREDIT,
                "Welcome credit for your first approved payment method"));
    }

    @Override
    public Optional<BigDecimal> tryDebit(String userId, BigDecimal amount, LedgerReason reason, String reference,
                                         String description) {
        requirePositive(amount);
        getOrCreate(userId);
        Wallet wallet = wallets.lockByUserId(userId).orElseThrow();
        if (wallet.getBalance().compareTo(amount) < 0) {
            return Optional.empty();
        }
        return Optional.of(move(wallet, LedgerEntry.Type.DEBIT, amount, reason, reference, description));
    }

    @Override
    public BigDecimal credit(String userId, BigDecimal amount, LedgerReason reason, String reference,
                             String description) {
        requirePositive(amount);
        getOrCreate(userId);
        Wallet wallet = wallets.lockByUserId(userId).orElseThrow();
        BigDecimal after = move(wallet, LedgerEntry.Type.CREDIT, amount, reason, reference, description);
        if (reason == LedgerReason.FUND_REQUEST) {
            events.publishEvent(new WalletCredited(userId, amount, after, reason, description));
        }
        return after;
    }

    @Override
    public BigDecimal balance(String userId) {
        return getOrCreate(userId).getBalance();
    }

    private BigDecimal move(Wallet wallet, LedgerEntry.Type type, BigDecimal amount, LedgerReason reason,
                            String reference, String description) {
        Instant now = clock.instant();
        BigDecimal scaled = amount.setScale(2, RoundingMode.HALF_UP);
        wallet.apply(type == LedgerEntry.Type.CREDIT ? scaled : scaled.negate(), now);
        ledger.save(new LedgerEntry(Ids.newId("led"), wallet, type, scaled, reason, reference, description, now));
        return wallet.getBalance();
    }

    private Wallet getOrCreate(String userId) {
        return wallets.findByUserId(userId).orElseGet(() -> {
            wallets.insertIfAbsent(Ids.newId("wal"), userId, clock.instant());
            return wallets.findByUserId(userId).orElseThrow();
        });
    }

    private static void requirePositive(BigDecimal amount) {
        if (amount == null || amount.signum() <= 0) {
            throw ApiException.badRequest("invalid_amount", "Amount must be positive.");
        }
    }
}
