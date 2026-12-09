package com.paynexus.gateway.internal;

import com.paynexus.identity.UserAccounts;
import com.paynexus.shared.Ids;
import com.paynexus.shared.config.PaynexusProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seeds the ShopKart demo merchant (owned by the default admin). Its test credentials come from
 * {@code PAYNEXUS_SEED_SHOPKART_*}; when not configured, random keys are generated (the owner can rotate them
 * from the UI to see the secret).
 */
@Component
@Order(40)
class MerchantSeeder implements ApplicationRunner {

    static final String SHOPKART_ID = "mrc_shopkart";
    private static final Logger log = LoggerFactory.getLogger(MerchantSeeder.class);

    private final MerchantRepository merchants;
    private final MerchantService service;
    private final UserAccounts users;
    private final PaynexusProperties properties;

    MerchantSeeder(MerchantRepository merchants, MerchantService service, UserAccounts users,
                   PaynexusProperties properties) {
        this.merchants = merchants;
        this.service = service;
        this.users = users;
        this.properties = properties;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        var keys = properties.seed().shopkart();
        if ((!properties.seed().demoData() && !keys.enabled()) || merchants.existsById(SHOPKART_ID)) {
            return;
        }
        var owner = users.admins().stream().findFirst();
        if (owner.isEmpty()) {
            return;
        }
        Merchant shopkart = new Merchant(SHOPKART_ID, owner.get().id(), owner.get().fullName(), owner.get().email(),
                "ShopKart", properties.uiBaseUrl() + "/checkout", properties.uiBaseUrl() + "/checkout/result", null,
                service.now());
        shopkart.decide(MerchantStatus.ACTIVE, "Seeded demo merchant", service.now());
        merchants.save(shopkart);
        String apiKey = orRandom(keys.apiKey(), "pk_test_" + Ids.random(24));
        service.issueKeys(shopkart, apiKey, orRandom(keys.apiSecret(), "sk_test_" + Ids.random(40)),
                orRandom(keys.webhookSecret(), "whsec_" + Ids.random(32)));
        log.info("Seeded demo merchant ShopKart (X-API-KEY {}; secret from PAYNEXUS_SEED_SHOPKART_API_SECRET "
                + "or generated)", apiKey);
    }

    private static String orRandom(String configured, String fallback) {
        return configured == null || configured.isBlank() ? fallback : configured;
    }
}
