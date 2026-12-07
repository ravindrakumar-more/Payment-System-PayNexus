package com.paynexus.identity.internal;

import com.paynexus.shared.config.PaynexusProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/** Seeds the demo end-user {@code demo@paynexus.com / demo@12345} when demo data is enabled. */
@Component
@Order(20)
class DemoUserSeeder implements ApplicationRunner {

    static final String DEMO_EMAIL = "demo@paynexus.com";
    private static final Logger log = LoggerFactory.getLogger(DemoUserSeeder.class);

    private final IdentityService identity;
    private final PaynexusProperties properties;

    DemoUserSeeder(IdentityService identity, PaynexusProperties properties) {
        this.identity = identity;
        this.properties = properties;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!properties.seed().demoData() || identity.findByEmail(DEMO_EMAIL).isPresent()) {
            return;
        }
        identity.createUser("Aarav Sharma", DEMO_EMAIL, "+91 98200 11223", "demo@12345", true);
        // A second user with a pending request gives the admin console something to review.
        identity.createUser("Priya Nair", "priya@paynexus.com", "+91 99000 55441", "demo@12345", true);
        log.info("Seeded demo users {} and priya@paynexus.com (password demo@12345)", DEMO_EMAIL);
    }
}
