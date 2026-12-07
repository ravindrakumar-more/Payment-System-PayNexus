package com.paynexus.shared.config;

import java.time.Duration;
import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** Platform-wide settings. Module specific settings live in each module's own properties class. */
@ConfigurationProperties("paynexus")
public record PaynexusProperties(
        @DefaultValue("http://localhost:3000") String uiBaseUrl,
        @DefaultValue Security security,
        @DefaultValue Seed seed,
        @DefaultValue Bootstrap bootstrap) {

    public record Security(
            /** HMAC key for signing JWTs (min 32 bytes). Override in every real environment. */
            @DefaultValue("change-me-dev-only-jwt-secret-at-least-32-bytes-long") String jwtSecret,
            @DefaultValue("12h") Duration jwtTtl,
            /** Base64 encoded 256-bit AES key used to encrypt card data and secrets at rest. */
            @DefaultValue("ZGV2LW9ubHktYWVzLWtleS0zMi1ieXRlcy1sb25nISE=") String encryptionKey,
            @DefaultValue("http://localhost:3000") List<String> corsAllowedOrigins) {
    }

    public record Seed(
            /** Seeds demo user, demo instruments and the ShopKart demo merchant. Turn off in production. */
            @DefaultValue("true") boolean demoData) {
    }

    public record Bootstrap(@DefaultValue Admin admin) {
        public record Admin(
                @DefaultValue("true") boolean enabled,
                @DefaultValue("admin@paynexus.com") String email,
                @DefaultValue("demo@12345") String password,
                @DefaultValue("Platform Admin") String fullName,
                @DefaultValue("+91 90000 00000") String phone) {
        }
    }
}
