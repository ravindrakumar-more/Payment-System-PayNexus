package com.paynexus.wallet;

import java.math.BigDecimal;

/** Published for INITIAL_CREDIT and FUND_REQUEST credits (refunds have their own gateway event). */
public record WalletCredited(String userId, BigDecimal amount, BigDecimal balanceAfter, LedgerReason reason,
                             String description) {
}
