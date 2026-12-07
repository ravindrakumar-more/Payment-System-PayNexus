package com.paynexus.wallet;

import java.math.BigDecimal;
import java.util.Optional;

/** Wallet API for other modules (the gateway). Both operations join the caller's transaction. */
public interface WalletOperations {

    /**
     * Debits the user's wallet if the balance covers {@code amount}.
     * Deliberately does not throw on insufficient funds so the caller's transaction stays usable
     * (the gateway records a FAILED payment in that case).
     *
     * @return the balance after the debit, or empty when the balance is insufficient
     */
    Optional<BigDecimal> tryDebit(String userId, BigDecimal amount, LedgerReason reason, String reference,
                                  String description);

    /** Credits the user's wallet and returns the balance afterwards. */
    BigDecimal credit(String userId, BigDecimal amount, LedgerReason reason, String reference, String description);

    BigDecimal balance(String userId);
}
