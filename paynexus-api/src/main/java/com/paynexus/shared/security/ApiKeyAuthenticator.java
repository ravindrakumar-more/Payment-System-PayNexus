package com.paynexus.shared.security;

import java.util.Optional;

/**
 * SPI implemented by the gateway module: resolves an API key/secret pair to a merchant.
 * Keeps the security plumbing in {@code shared} free of any dependency on the gateway module.
 */
public interface ApiKeyAuthenticator {

    Optional<MerchantPrincipal> authenticate(String apiKey, String apiSecret);
}
