package com.paynexus.gateway;

public record MerchantApplied(String merchantId, String merchantName, String ownerName, String ownerEmail,
                              String website) {
}
