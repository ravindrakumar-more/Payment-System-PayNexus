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
        users.createAdmin(admin.fullName(), admin.email(), admin.phone(), admin.password());
        log.warn("Bootstrapped default admin {} — change its password / override PAYNEXUS_BOOTSTRAP_ADMIN_* "
                + "in any shared environment.", admin.email());
    }
}
