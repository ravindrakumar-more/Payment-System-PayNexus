package com.paynexus.gateway.internal;

import java.time.Duration;
import java.time.ZoneId;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * @param sessionTtl          lifetime of a checkout session
 * @param declineAmountSuffix simulated issuer decline: amounts whose rupee part ends with this are declined
 *                            (empty string disables the rule)
 * @param dailyLimitZone      the zone that defines "today" for instrument daily limits
 */
@ConfigurationProperties("paynexus.gateway")
record GatewayProperties(@DefaultValue("30m") Duration sessionTtl,
                         @DefaultValue("01") String declineAmountSuffix,
                         @DefaultValue("Asia/Kolkata") ZoneId dailyLimitZone,
                         @DefaultValue Webhooks webhooks) {

    record Webhooks(@DefaultValue("6") int maxAttempts,
                    @DefaultValue("5s") Duration timeout,
                    @DefaultValue("1m") Duration initialBackoff) {
    }
}
