package com.paynexus.onboarding.internal;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * @param autoApproveEnabled approve PENDING payment-method requests automatically when no admin acted in time
 * @param autoApproveAfter   how long a request waits for an admin before auto-approval
 */
@ConfigurationProperties("paynexus.onboarding")
record OnboardingProperties(@DefaultValue("false") boolean autoApproveEnabled,
                            @DefaultValue("1h") Duration autoApproveAfter) {
}
