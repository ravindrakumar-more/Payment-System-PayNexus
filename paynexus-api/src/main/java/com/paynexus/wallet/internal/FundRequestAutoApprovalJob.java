package com.paynexus.wallet.internal;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Approves fund requests whose {@code autoApproveAt} has passed without an admin decision.
 * Delay: {@code paynexus.wallet.fund-request.auto-approve-after} (default 1h).
 */
@Component
class FundRequestAutoApprovalJob {

    private static final Logger log = LoggerFactory.getLogger(FundRequestAutoApprovalJob.class);

    private final FundRequestService service;
    private final WalletProperties properties;

    FundRequestAutoApprovalJob(FundRequestService service, WalletProperties properties) {
        this.service = service;
        this.properties = properties;
    }

    @Scheduled(fixedDelayString = "${paynexus.wallet.fund-request.check-interval:60s}", initialDelay = 20_000)
    void run() {
        if (!properties.fundRequest().autoApproveEnabled()) {
            return;
        }
        for (String id : service.dueForAutoApproval()) {
            try {
                service.decide(id, FundRequest.Status.APPROVED, "Auto-approved: no admin action within "
                                + properties.fundRequest().autoApproveAfter().toMinutes() + " minutes.",
                        FundRequestService.SYSTEM_DECIDER, true);
                log.info("Auto-approved fund request {}", id);
            } catch (RuntimeException e) {
                // e.g. an admin decided it concurrently (optimistic lock / not pending) — safe to skip.
                log.debug("Auto-approval of {} skipped: {}", id, e.getMessage());
            }
        }
    }
}
