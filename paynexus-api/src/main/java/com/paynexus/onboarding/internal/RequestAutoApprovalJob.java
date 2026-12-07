package com.paynexus.onboarding.internal;

import java.time.Clock;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Optional (off by default): approves payment-method requests no admin handled in time. */
@Component
class RequestAutoApprovalJob {

    private static final Logger log = LoggerFactory.getLogger(RequestAutoApprovalJob.class);

    private final OnboardingService service;
    private final OnboardingProperties properties;
    private final Clock clock;

    RequestAutoApprovalJob(OnboardingService service, OnboardingProperties properties, Clock clock) {
        this.service = service;
        this.properties = properties;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${paynexus.onboarding.auto-approve-check-interval:60s}", initialDelay = 30_000)
    void run() {
        if (!properties.autoApproveEnabled()) {
            return;
        }
        for (String id : service.pendingOlderThan(clock.instant().minus(properties.autoApproveAfter()))) {
            try {
                service.decide(id, RequestStatus.APPROVED, "Auto-approved: no admin action within "
                        + properties.autoApproveAfter().toMinutes() + " minutes.", OnboardingService.SYSTEM_DECIDER, true);
                log.info("Auto-approved payment method request {}", id);
            } catch (RuntimeException e) {
                log.warn("Auto-approval of {} skipped: {}", id, e.getMessage());
            }
        }
    }
}
