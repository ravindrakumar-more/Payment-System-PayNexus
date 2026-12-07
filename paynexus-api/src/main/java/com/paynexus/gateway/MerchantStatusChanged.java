package com.paynexus.gateway;

/** Published when an admin approves, rejects or suspends a merchant application. */
public record MerchantStatusChanged(String merchantId, String merchantName, String ownerUserId, String ownerName,
                                    String ownerEmail, String status, String adminNote) {
}
