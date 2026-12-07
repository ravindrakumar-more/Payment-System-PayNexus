package com.paynexus.notification.internal;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Map;

import com.paynexus.adminmgmt.AdminInvited;
import com.paynexus.gateway.MerchantApplied;
import com.paynexus.gateway.MerchantStatusChanged;
import com.paynexus.gateway.PaymentCompleted;
import com.paynexus.gateway.RefundProcessed;
import com.paynexus.identity.EmailVerified;
import com.paynexus.identity.UserAccounts;
import com.paynexus.identity.UserView;
import com.paynexus.identity.VerificationEmailRequested;
import com.paynexus.onboarding.PaymentMethodApproved;
import com.paynexus.onboarding.PaymentMethodRejected;
import com.paynexus.onboarding.PaymentMethodRequested;
import com.paynexus.shared.config.PaynexusProperties;
import com.paynexus.wallet.FundRequestCreated;
import com.paynexus.wallet.FundRequestRejected;
import com.paynexus.wallet.WalletCredited;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

/** One listener per domain event → one (or more) emails. */
@Component
class NotificationListeners {

    private static final DateTimeFormatter WHEN = DateTimeFormatter.ofPattern("d MMM yyyy, hh:mm a")
            .withZone(ZoneId.of("Asia/Kolkata"));

    private final EmailSender mail;
    private final UserAccounts users;
    private final PaynexusProperties platform;

    NotificationListeners(EmailSender mail, UserAccounts users, PaynexusProperties platform) {
        this.mail = mail;
        this.users = users;
        this.platform = platform;
    }

    /* -------------------------------------------------- identity */

    @ApplicationModuleListener
    void on(VerificationEmailRequested e) {
        String url = UriComponentsBuilder.fromUriString(platform.uiBaseUrl()).path("/verify-email")
                .queryParam("token", e.token()).toUriString();
        mail.send(e.email(), "Verify your PayNexus email", "01-email-verification", "Account security",
                Map.of("USER_NAME", e.fullName(), "VERIFICATION_URL", url, "TOKEN", e.token(),
                        "EXPIRES_IN", "24 hours"));
    }

    @ApplicationModuleListener
    void on(EmailVerified e) {
        mail.send(e.email(), "Welcome to PayNexus", "08-welcome", "Welcome aboard",
                Map.of("USER_NAME", e.fullName(), "DASHBOARD_URL", ui("/dashboard")));
    }

    /* -------------------------------------------------- admin management */

    @ApplicationModuleListener
    void on(AdminInvited e) {
        mail.send(e.email(), "You're invited to be a PayNexus admin", "09-admin-invite", "Admin onboarding",
                Map.of("INVITED_BY", e.invitedByName(), "INVITE_URL", e.inviteUrl(),
                        "EXPIRES_AT", WHEN.format(e.expiresAt())));
    }

    /* -------------------------------------------------- onboarding */

    @ApplicationModuleListener
    void on(PaymentMethodRequested e) {
        mail.send(e.userEmail(), "We received your " + e.type().label() + " request", "02-request-received",
                "Request received", Map.of("USER_NAME", e.userName(), "REQUEST_TYPE", e.type().label(),
                        "METHOD_SUMMARY", e.methodSummary(), "DAILY_LIMIT", money(e.dailyLimit()),
                        "REQUEST_ID", e.requestId(), "DASHBOARD_URL", ui("/dashboard")));
        for (UserView admin : users.activeAdmins()) {
            mail.send(admin.email(), "New " + e.type().label() + " request from " + e.userName(),
                    "07-admin-new-request", "Action required", Map.of("USER_NAME", e.userName(),
                            "USER_EMAIL", e.userEmail(), "REQUEST_TYPE", e.type().label(),
                            "METHOD_SUMMARY", e.methodSummary(), "DAILY_LIMIT", money(e.dailyLimit()),
                            "REQUEST_ID", e.requestId(), "ADMIN_CONSOLE_URL", ui("/admin")));
        }
    }

    @ApplicationModuleListener
    void on(PaymentMethodApproved e) {
        mail.send(e.userEmail(), "Your " + e.type().label() + " is approved", "03-request-approved", "Approved",
                Map.of("USER_NAME", e.userName(), "REQUEST_TYPE", e.type().label(),
                        "METHOD_SUMMARY", e.methodSummary(), "DAILY_LIMIT", money(e.dailyLimit()),
                        "ADMIN_NOTE", e.adminNote() == null ? "—" : e.adminNote(), "DASHBOARD_URL", ui("/dashboard")));
    }

    @ApplicationModuleListener
    void on(PaymentMethodRejected e) {
        mail.send(e.userEmail(), "Update on your " + e.type().label() + " request", "04-request-rejected",
                "Request update", Map.of("USER_NAME", e.userName(), "REQUEST_TYPE", e.type().label(),
                        "METHOD_SUMMARY", e.methodSummary(), "REJECTION_REASON", e.reason(),
                        "DASHBOARD_URL", ui("/dashboard")));
    }

    /* -------------------------------------------------- wallet */

    @ApplicationModuleListener
    void on(WalletCredited e) {
        users.find(e.userId()).ifPresent(u -> mail.send(u.email(), "Your PayNexus wallet was credited " + money(e.amount()),
                "10-wallet-credited", "Wallet", Map.of("USER_NAME", u.fullName(), "AMOUNT", money(e.amount()),
                        "BALANCE", money(e.balanceAfter()), "DESCRIPTION", e.description(),
                        "DASHBOARD_URL", ui("/dashboard"))));
    }

    @ApplicationModuleListener
    void on(FundRequestCreated e) {
        String auto = e.autoApproveAt() == null ? "It needs a manual decision."
                : "If no admin acts, it will be auto-approved at " + WHEN.format(e.autoApproveAt()) + ".";
        for (UserView admin : users.activeAdmins()) {
            notice(admin, "New fund request: " + money(e.amount()),
                    e.userName() + " (" + e.userEmail() + ") requested " + money(e.amount()) + " — \"" + e.reason()
                            + "\". " + auto, ui("/admin"), "Review request");
        }
    }

    @ApplicationModuleListener
    void on(FundRequestRejected e) {
        users.find(e.userId()).ifPresent(u -> notice(u, "Fund request not approved",
                "Your request for " + money(e.amount()) + " was not approved. Reason: " + e.reason(),
                ui("/dashboard"), "Open dashboard"));
    }

    /* -------------------------------------------------- gateway */

    @ApplicationModuleListener
    void on(PaymentCompleted e) {
        users.find(e.userId()).ifPresent(u -> {
            if (e.succeeded()) {
                mail.send(u.email(), "Payment receipt — " + money(e.amount()) + " to " + e.merchantName(),
                        "05-payment-receipt-success", "Payment receipt", Map.of("USER_NAME", u.fullName(),
                                "AMOUNT", money(e.amount()), "MERCHANT_NAME", e.merchantName(), "ORDER_ID", e.orderId(),
                                "PAYMENT_ID", e.paymentId(), "METHOD_LABEL", e.instrumentLabel(),
                                "DATETIME", WHEN.format(e.createdAt()), "RECEIPT_URL", ui("/dashboard")));
            } else {
                mail.send(u.email(), "Payment failed — " + e.merchantName(), "06-payment-failed", "Payment failed",
                        Map.of("USER_NAME", u.fullName(), "AMOUNT", money(e.amount()),
                                "MERCHANT_NAME", e.merchantName(), "ORDER_ID", e.orderId(), "PAYMENT_ID", e.paymentId(),
                                "METHOD_LABEL", e.instrumentLabel(), "FAILURE_REASON", e.failureReason(),
                                "RETRY_URL", ui("/pay?session=" + e.sessionId())));
            }
        });
    }

    @ApplicationModuleListener
    void on(RefundProcessed e) {
        users.find(e.userId()).ifPresent(u -> notice(u, "Refund of " + money(e.amount()) + " processed",
                e.merchantName() + " refunded " + money(e.amount()) + " for order " + e.orderId() + " (" + e.reason()
                        + "). The amount is back in your PayNexus wallet.", ui("/dashboard"), "View wallet"));
    }

    @ApplicationModuleListener
    void on(MerchantApplied e) {
        for (UserView admin : users.activeAdmins()) {
            notice(admin, "New merchant application: " + e.merchantName(),
                    e.ownerName() + " (" + e.ownerEmail() + ") applied for gateway API access for " + e.merchantName()
                            + " (" + e.website() + ").", ui("/admin"), "Review application");
        }
    }

    @ApplicationModuleListener
    void on(MerchantStatusChanged e) {
        String message = switch (e.status()) {
            case "ACTIVE" -> "Your merchant account " + e.merchantName() + " is approved. Generate your API keys "
                    + "from Dashboard → Developer / API to start accepting payments.";
            case "REJECTED" -> "Your merchant application for " + e.merchantName() + " was not approved. Reason: "
                    + e.adminNote();
            default -> "Your merchant account " + e.merchantName() + " has been suspended. Reason: " + e.adminNote();
        };
        users.find(e.ownerUserId()).ifPresent(u -> notice(u, "Merchant account update: " + e.merchantName(),
                message, ui("/dashboard"), "Open dashboard"));
    }

    /* -------------------------------------------------- helpers */

    private void notice(UserView to, String title, String message, String url, String cta) {
        mail.send(to.email(), title, "11-notice", "Notification", Map.of("TITLE", title, "USER_NAME", to.fullName(),
                "MESSAGE", message, "CTA_URL", url, "CTA_LABEL", cta));
    }

    private String ui(String path) {
        return platform.uiBaseUrl() + path;
    }

    private static String money(BigDecimal amount) {
        return NumberFormat.getCurrencyInstance(Locale.of("en", "IN")).format(amount);
    }

}
