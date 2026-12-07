package com.paynexus.gateway.internal;

import com.paynexus.identity.UserAccounts;
import com.paynexus.shared.config.PaynexusProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seeds the ShopKart demo merchant with well-known test credentials:
 * {@code pk_test_shopkart / sk_test_shopkart_demo}, webhook secret {@code whsec_shopkart_demo}.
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
        if (!properties.seed().demoData() || merchants.existsById(SHOPKART_ID)) {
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
        service.issueKeys(shopkart, "pk_test_shopkart", "sk_test_shopkart_demo", "whsec_shopkart_demo");
        log.info("Seeded demo merchant ShopKart (X-API-KEY pk_test_shopkart / X-API-SECRET sk_test_shopkart_demo)");
    }
}
