package com.paynexus.adminmgmt.internal;

import com.paynexus.identity.UserAccounts;
import com.paynexus.shared.config.PaynexusProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/**
 * Creates the default platform admin on first start (when no admin exists yet).
 * Credentials come from {@code paynexus.bootstrap.admin.*} (env: PAYNEXUS_BOOTSTRAP_ADMIN_EMAIL / _PASSWORD).
 */
@Component
@Order(10)
class AdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);

    private final UserAccounts users;
    private final PaynexusProperties properties;

    AdminBootstrap(UserAccounts users, PaynexusProperties properties) {
        this.users = users;
        this.properties = properties;
    }

    @Override
    public void run(ApplicationArguments args) {
        var admin = properties.bootstrap().admin();
        if (!admin.enabled() || !users.admins().isEmpty()) {
            return;
        }
        if (admin.password() == null || admin.password().isBlank()) {
            throw new IllegalStateException("No admin exists yet and PAYNEXUS_BOOTSTRAP_ADMIN_PASSWORD is not set. "
                    + "Set it (see .env.example) so the default admin can be created.");
        }
        users.createAdmin(admin.fullName(), admin.email(), admin.phone(), admin.password());
        log.info("Bootstrapped default admin {} (password from PAYNEXUS_BOOTSTRAP_ADMIN_PASSWORD)", admin.email());
    }
}
