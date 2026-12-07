package com.paynexus.wallet;

import java.math.BigDecimal;

public record FundRequestRejected(String fundRequestId, String userId, BigDecimal amount, String reason) {
}
