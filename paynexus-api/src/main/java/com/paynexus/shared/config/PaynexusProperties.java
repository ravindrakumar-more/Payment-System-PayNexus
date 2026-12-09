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

    /**
     * Secrets have NO defaults on purpose: they must come from the environment / a git-ignored .env file
     * (see .env.example and scripts/generate-env.sh). The app refuses to start without them.
     *
     * @param jwtSecret     HMAC key for signing JWTs (min 32 bytes)
     * @param encryptionKey base64 encoded 256-bit AES key used to encrypt card data and secrets at rest
     */
    public record Security(
            String jwtSecret,
            @DefaultValue("12h") Duration jwtTtl,
            String encryptionKey,
            @DefaultValue("http://localhost:3000") List<String> corsAllowedOrigins) {
    }

    /**
     * @param demoData     seeds demo users, instruments and the ShopKart demo merchant (turn off in production)
     * @param demoPassword password for the seeded demo users; seeding of users is skipped when blank
     * @param shopkart     optional ShopKart-only seeding and credentials; random credentials when blank
     */
    public record Seed(
            @DefaultValue("false") boolean demoData,
            String demoPassword,
            @DefaultValue Shopkart shopkart) {

        public record Shopkart(
                @DefaultValue("false") boolean enabled,
                String apiKey,
                String apiSecret,
                String webhookSecret) {
        }
    }

    public record Bootstrap(@DefaultValue Admin admin) {
        public record Admin(
                @DefaultValue("true") boolean enabled,
                @DefaultValue("admin@paynexus.com") String email,
                /* No default: must be provided (PAYNEXUS_BOOTSTRAP_ADMIN_PASSWORD). */
                String password,
                @DefaultValue("Platform Admin") String fullName,
                @DefaultValue("+91 90000 00000") String phone) {
        }
    }
}
