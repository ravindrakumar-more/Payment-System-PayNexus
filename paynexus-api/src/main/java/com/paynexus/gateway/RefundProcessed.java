package com.paynexus.gateway;

import java.math.BigDecimal;

public record RefundProcessed(String refundId, String paymentId, String userId, String merchantName,
                              String orderId, BigDecimal amount, String reason) {
}
