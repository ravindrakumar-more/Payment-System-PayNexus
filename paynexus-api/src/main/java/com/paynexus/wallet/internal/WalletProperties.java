package com.paynexus.wallet.internal;

import java.math.BigDecimal;
import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * @param initialCredit credited once, when the user's first payment method is approved
 */
@ConfigurationProperties("paynexus.wallet")
record WalletProperties(@DefaultValue("50000") BigDecimal initialCredit,
                        @DefaultValue FundRequestSettings fundRequest) {

    /**
     * @param autoApproveEnabled approve a pending fund request automatically when no admin decided in time
     * @param autoApproveAfter   time an admin has to decide before auto-approval (default 1 hour)
     */
    record FundRequestSettings(@DefaultValue("100") BigDecimal minAmount,
                               @DefaultValue("100000") BigDecimal maxAmount,
                               @DefaultValue("true") boolean autoApproveEnabled,
                               @DefaultValue("1h") Duration autoApproveAfter) {
    }
}
