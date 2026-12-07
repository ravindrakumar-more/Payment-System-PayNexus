package com.paynexus;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.modulith.Modulithic;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * PayNexus platform — a Spring Modulith application.
 *
 * <p>Application modules (one per top-level package):
 * <ul>
 *   <li>{@code shared}       – cross-cutting: errors, ids, crypto, security plumbing (open module)</li>
 *   <li>{@code identity}     – users, registration, login (JWT), email verification</li>
 *   <li>{@code adminmgmt}    – admin bootstrap, admin invites, activate/deactivate admins</li>
 *   <li>{@code onboarding}   – credit/debit card + UPI requests, admin decisions, instruments</li>
 *   <li>{@code wallet}       – one wallet per user, ledger, fund requests with auto-approval</li>
 *   <li>{@code gateway}      – merchants, API keys, checkout sessions, payments, refunds, webhooks</li>
 *   <li>{@code demostore}    – built-in demo merchant ("ShopKart") that exercises the gateway</li>
 *   <li>{@code notification} – transactional emails driven by domain events</li>
 * </ul>
 */
@Modulithic(sharedModules = "shared")
@SpringBootApplication
@ConfigurationPropertiesScan
@EnableAsync
@EnableScheduling
public class PaynexusApplication {

    public static void main(String[] args) {
        SpringApplication.run(PaynexusApplication.class, args);
    }
}
