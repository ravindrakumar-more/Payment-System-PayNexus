package com.paynexus.shared.security;

/** A merchant authenticated with its API key + secret (server-to-server gateway calls). */
public record MerchantPrincipal(String merchantId, String merchantName) {
}
