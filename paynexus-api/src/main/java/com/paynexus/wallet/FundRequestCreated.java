package com.paynexus.wallet;

import java.math.BigDecimal;
import java.time.Instant;

public record FundRequestCreated(String fundRequestId, String userId, String userName, String userEmail,
                                 BigDecimal amount, String reason, Instant autoApproveAt) {
}
