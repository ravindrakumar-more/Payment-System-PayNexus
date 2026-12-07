package com.paynexus.wallet.internal;

import com.paynexus.onboarding.PaymentMethodApproved;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** Credits the configured welcome amount (default ₹50,000) on the user's first approved payment method. */
@Component
class InitialCreditListener {

    private final WalletService wallets;
    private final WalletProperties properties;

    InitialCreditListener(WalletService wallets, WalletProperties properties) {
        this.wallets = wallets;
        this.properties = properties;
    }

    @ApplicationModuleListener
    void on(PaymentMethodApproved event) {
        wallets.grantInitialCredit(event.userId(), properties.initialCredit(), event.requestId());
    }
}
