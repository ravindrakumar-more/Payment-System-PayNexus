package com.paynexus.gateway;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;

/** A checkout session as returned to the merchant. Redirect the customer to {@code checkoutUrl}. */
public record SessionView(String id, String checkoutUrl, String status, BigDecimal amount, String currency,
                          String orderId, String description, String callbackUrl, String paymentId,
                          Map<String, String> metadata, Instant expiresAt, Instant createdAt) {
}
