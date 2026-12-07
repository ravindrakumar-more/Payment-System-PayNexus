package com.paynexus.onboarding.internal;

import java.math.BigDecimal;

import com.paynexus.identity.UserAccounts;
import com.paynexus.onboarding.PaymentMethodType;
import com.paynexus.shared.config.PaynexusProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/** Demo data: the demo user gets an approved Visa credit card and UPI handle (which also funds the wallet). */
@Component
@Order(30)
class OnboardingSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(OnboardingSeeder.class);

    private final OnboardingService service;
    private final UserAccounts users;
    private final PaynexusProperties properties;

    OnboardingSeeder(OnboardingService service, UserAccounts users, PaynexusProperties properties) {
        this.service = service;
        this.users = users;
        this.properties = properties;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!properties.seed().demoData()) {
            return;
        }
        users.findByEmail("demo@paynexus.com").ifPresent(demo -> {
            if (!service.forUser(demo.id()).isEmpty()) {
                return;
            }
            var card = service.create(demo.id(), new OnboardingDtos.CreateRequest(PaymentMethodType.CREDIT_CARD,
                    "Aarav Sharma", "4242424242424242", "09", "2030", "123", null, "HDFC Bank",
                    new BigDecimal("100000")));
            service.decide(card.id(), RequestStatus.APPROVED, "Seeded demo card", "Platform Admin", false);
            var upi = service.create(demo.id(), new OnboardingDtos.CreateRequest(PaymentMethodType.UPI,
                    null, null, null, null, null, "aarav@okhdfc", "HDFC Bank", new BigDecimal("50000")));
            service.decide(upi.id(), RequestStatus.APPROVED, "Seeded demo UPI", "Platform Admin", false);
            log.info("Seeded demo instruments for {}", demo.email());
        });
        users.findByEmail("priya@paynexus.com").ifPresent(priya -> {
            if (service.forUser(priya.id()).isEmpty()) {
                service.create(priya.id(), new OnboardingDtos.CreateRequest(PaymentMethodType.DEBIT_CARD,
                        "Priya Nair", "5555555555554444", "04", "2029", "456", null, "ICICI Bank",
                        new BigDecimal("75000")));
            }
        });
    }
}
