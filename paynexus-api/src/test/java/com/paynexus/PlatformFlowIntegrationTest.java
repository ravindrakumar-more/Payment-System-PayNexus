package com.paynexus;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.Supplier;

import com.paynexus.adminmgmt.AdminInvited;
import com.paynexus.identity.VerificationEmailRequested;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.event.EventListener;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * End-to-end over real HTTP against PostgreSQL (Testcontainers): auth, onboarding, wallet, admin management,
 * merchant gateway (sessions, payments, signed callback, refunds) and security rules.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({TestcontainersConfig.class, PlatformFlowIntegrationTest.EventCapture.class})
@ActiveProfiles("test")
class PlatformFlowIntegrationTest {

    static final List<Object> EVENTS = new CopyOnWriteArrayList<>();

    // Every credential is generated per run: no secret material lives in the repository, not even for tests.
    static final String DEMO_PASSWORD = "Demo" + UUID.randomUUID() + "1";
    static final String ADMIN_PASSWORD = "Admin" + UUID.randomUUID() + "1";
    static final String SHOPKART_KEY = "pk_test_" + UUID.randomUUID().toString().replace("-", "");
    static final String SHOPKART_SECRET = "sk_test_" + UUID.randomUUID().toString().replace("-", "");

    @DynamicPropertySource
    static void secrets(DynamicPropertyRegistry registry) {
        byte[] aes = new byte[32];
        new java.security.SecureRandom().nextBytes(aes);
        registry.add("paynexus.security.jwt-secret", () -> UUID.randomUUID() + "-" + UUID.randomUUID());
        registry.add("paynexus.security.encryption-key", () -> java.util.Base64.getEncoder().encodeToString(aes));
        registry.add("paynexus.bootstrap.admin.password", () -> ADMIN_PASSWORD);
        registry.add("paynexus.seed.demo-data", () -> "true");
        registry.add("paynexus.seed.demo-password", () -> DEMO_PASSWORD);
        registry.add("paynexus.seed.shopkart.api-key", () -> SHOPKART_KEY);
        registry.add("paynexus.seed.shopkart.api-secret", () -> SHOPKART_SECRET);
    }

    @TestConfiguration
    static class EventCapture {
        @Bean
        Object capturer() {
            return new Object() {
                @EventListener
                void on(VerificationEmailRequested e) {
                    EVENTS.add(e);
                }

                @EventListener
                void on(AdminInvited e) {
                    EVENTS.add(e);
                }
            };
        }
    }

    record Res(int status, Map<String, Object> body, List<Map<String, Object>> list) {
        Object get(String key) {
            return body.get(key);
        }

        String str(String key) {
            return String.valueOf(body.get(key));
        }

        @SuppressWarnings("unchecked")
        Map<String, Object> map(String key) {
            return (Map<String, Object>) body.get(key);
        }
    }

    @LocalServerPort
    int port;
    RestClient http;

    @BeforeEach
    void setUp() {
        http = RestClient.builder().baseUrl("http://localhost:" + port).build();
    }

    /* ------------------------------------------------------------------ helpers */

    @SuppressWarnings("unchecked")
    Res call(HttpMethod method, String path, Object body, HttpHeaders headers) {
        var spec = http.method(method).uri(path).headers(h -> {
            if (headers != null) {
                h.addAll(headers);
            }
        });
        if (body != null) {
            spec = spec.contentType(MediaType.APPLICATION_JSON).body(body);
        }
        return spec.exchange((req, res) -> {
            int status = res.getStatusCode().value();
            byte[] bytes = res.getBody().readAllBytes();
            if (bytes.length == 0) {
                return new Res(status, Map.of(), List.of());
            }
            String text = new String(bytes);
            var mapper = tools.jackson.databind.json.JsonMapper.builder().build();
            if (text.startsWith("[")) {
                return new Res(status, Map.of(), mapper.readValue(text, List.class));
            }
            return new Res(status, mapper.readValue(text, Map.class), List.of());
        });
    }

    HttpHeaders bearer(String token) {
        HttpHeaders h = new HttpHeaders();
        h.setBearerAuth(token);
        return h;
    }

    HttpHeaders merchantKeys(String key, String secret) {
        HttpHeaders h = new HttpHeaders();
        h.set("X-API-KEY", key);
        h.set("X-API-SECRET", secret);
        return h;
    }

    String login(String email, String password) {
        Res res = call(HttpMethod.POST, "/api/v1/auth/login", Map.of("email", email, "password", password), null);
        assertThat(res.status()).as("login " + email).isEqualTo(200);
        return res.str("accessToken");
    }

    BigDecimal balance(String token) {
        return new BigDecimal(call(HttpMethod.GET, "/api/v1/wallet", null, bearer(token)).str("balance"));
    }

    static <T> T eventually(Supplier<T> supplier, java.util.function.Predicate<T> done) throws InterruptedException {
        Instant deadline = Instant.now().plus(Duration.ofSeconds(20));
        T value = supplier.get();
        while (!done.test(value) && Instant.now().isBefore(deadline)) {
            Thread.sleep(250);
            value = supplier.get();
        }
        return value;
    }

    /* ------------------------------------------------------------------ tests */

    @Test
    void securityRulesAreEnforced() {
        assertThat(call(HttpMethod.GET, "/api/v1/wallet", null, null).status()).isEqualTo(401);
        String user = login("demo@paynexus.com", DEMO_PASSWORD);
        assertThat(call(HttpMethod.GET, "/api/v1/admin/requests", null, bearer(user)).status()).isEqualTo(403);
        assertThat(call(HttpMethod.GET, "/gateway/v1/payments?orderId=x", null, merchantKeys("pk_test_shopkart", "wrong"))
                .status()).isEqualTo(401);
        assertThat(call(HttpMethod.GET, "/gateway/v1/payments?orderId=x", null, bearer(user)).status()).isEqualTo(403);
        assertThat(call(HttpMethod.POST, "/api/v1/auth/login",
                Map.of("email", "demo@paynexus.com", "password", "nope12345"), null).status()).isEqualTo(401);
    }

    @Test
    void registrationVerificationOnboardingAndWelcomeCredit() throws Exception {
        String email = "user-" + UUID.randomUUID().toString().substring(0, 8) + "@example.com";
        Res reg = call(HttpMethod.POST, "/api/v1/auth/register", Map.of("fullName", "Test User", "email", email,
                "phone", "+91 98765 43210", "password", "Passw0rd!"), null);
        assertThat(reg.status()).isEqualTo(201);
        String token = reg.str("accessToken");
        assertThat(reg.map("user").get("emailVerified")).isEqualTo(false);

        // duplicate email
        assertThat(call(HttpMethod.POST, "/api/v1/auth/register", Map.of("fullName", "Test User", "email", email,
                "phone", "+91 98765 43210", "password", "Passw0rd!"), null).status()).isEqualTo(409);

        Map<String, Object> card = Map.of("type", "CREDIT_CARD", "cardHolderName", "Test User",
                "cardNumber", "4111 1111 1111 1111", "expiryMonth", "12", "expiryYear", "2031", "cvv", "123",
                "bankName", "HDFC Bank", "dailyLimit", 20000);
        // card needs verified email
        assertThat(call(HttpMethod.POST, "/api/v1/requests", card, bearer(token)).status()).isEqualTo(422);
        // fund requests need an activated wallet
        assertThat(call(HttpMethod.POST, "/api/v1/wallet/fund-requests", Map.of("amount", 500, "reason", "test"),
                bearer(token)).status()).isEqualTo(422);

        String verifyToken = EVENTS.stream().filter(VerificationEmailRequested.class::isInstance)
                .map(VerificationEmailRequested.class::cast).filter(e -> e.email().equals(email))
                .reduce((a, b) -> b).orElseThrow().token();
        assertThat(call(HttpMethod.GET, "/api/v1/auth/verify-email?token=" + verifyToken, null, null).status())
                .isEqualTo(200);
        assertThat(call(HttpMethod.GET, "/api/v1/auth/verify-email?token=" + verifyToken, null, null).status())
                .as("token is single-use").isEqualTo(400);

        // Luhn failure
        Map<String, Object> badCard = new java.util.HashMap<>(card);
        badCard.put("cardNumber", "4111111111111112");
        assertThat(call(HttpMethod.POST, "/api/v1/requests", badCard, bearer(token)).status()).isEqualTo(400);

        Res created = call(HttpMethod.POST, "/api/v1/requests", card, bearer(token));
        assertThat(created.status()).isEqualTo(201);
        assertThat(created.str("cardNumberMasked")).endsWith("1111");
        assertThat(created.body()).doesNotContainKeys("cardNumber", "cvv");
        assertThat(call(HttpMethod.POST, "/api/v1/requests", card, bearer(token)).status())
                .as("one pending per type").isEqualTo(409);

        String admin = login("admin@paynexus.com", ADMIN_PASSWORD);
        String requestId = created.str("id");
        assertThat(call(HttpMethod.POST, "/api/v1/admin/requests/" + requestId + "/decision",
                Map.of("decision", "REJECTED"), bearer(admin)).status()).as("reason required").isEqualTo(422);
        Res approved = call(HttpMethod.POST, "/api/v1/admin/requests/" + requestId + "/decision",
                Map.of("decision", "APPROVED", "adminNote", "KYC ok"), bearer(admin));
        assertThat(approved.status()).isEqualTo(200);
        assertThat(approved.str("status")).isEqualTo("APPROVED");
        assertThat(call(HttpMethod.POST, "/api/v1/admin/requests/" + requestId + "/decision",
                Map.of("decision", "APPROVED"), bearer(admin)).status()).as("already decided").isEqualTo(409);

        // Initial ₹50,000 credit arrives asynchronously after commit
        BigDecimal bal = eventually(() -> balance(token), b -> b.signum() > 0);
        assertThat(bal).isEqualByComparingTo("50000");
        Res instruments = call(HttpMethod.GET, "/api/v1/instruments", null, bearer(token));
        assertThat(instruments.list()).hasSize(1);
        assertThat(instruments.list().getFirst().get("displayLabel")).isEqualTo("Visa •• 1111");
    }

    @Test
    void fundRequestIsAutoApprovedWhenNoAdminActs() throws Exception {
        String user = login("demo@paynexus.com", DEMO_PASSWORD);
        BigDecimal before = eventually(() -> balance(user), b -> b.signum() > 0);
        Res fr = call(HttpMethod.POST, "/api/v1/wallet/fund-requests", Map.of("amount", 1234, "reason", "Top up please"),
                bearer(user));
        assertThat(fr.status()).isEqualTo(201);
        assertThat(fr.get("autoApproveAt")).isNotNull();
        assertThat(call(HttpMethod.POST, "/api/v1/wallet/fund-requests", Map.of("amount", 200, "reason", "again"),
                bearer(user)).status()).isEqualTo(409);

        BigDecimal after = eventually(() -> balance(user), b -> b.compareTo(before) > 0);
        assertThat(after.subtract(before)).isEqualByComparingTo("1234");
        Res mine = call(HttpMethod.GET, "/api/v1/wallet/fund-requests", null, bearer(user));
        assertThat(mine.list().getFirst()).containsEntry("status", "APPROVED").containsEntry("autoApproved", true);
    }

    @Test
    void merchantCheckoutPaymentCallbackAndRefund() throws Exception {
        HttpHeaders shopkart = merchantKeys(SHOPKART_KEY, SHOPKART_SECRET);
        String user = login("demo@paynexus.com", DEMO_PASSWORD);
        eventually(() -> balance(user), b -> b.signum() > 0);

        String orderId = "ORD-" + UUID.randomUUID().toString().substring(0, 8);
        HttpHeaders withIdem = merchantKeys(SHOPKART_KEY, SHOPKART_SECRET);
        withIdem.set("Idempotency-Key", orderId);
        Map<String, Object> sessionBody = Map.of("amount", 2499, "orderId", orderId, "description", "Headphones");
        Res session = call(HttpMethod.POST, "/gateway/v1/checkout/sessions", sessionBody, withIdem);
        assertThat(session.status()).isEqualTo(201);
        assertThat(session.str("checkoutUrl")).contains("/pay?session=" + session.str("id"));
        assertThat(call(HttpMethod.POST, "/gateway/v1/checkout/sessions", sessionBody, withIdem).str("id"))
                .as("idempotent replay").isEqualTo(session.str("id"));
        assertThat(call(HttpMethod.POST, "/gateway/v1/checkout/sessions", sessionBody, shopkart).status())
                .as("duplicate order").isEqualTo(409);
        assertThat(call(HttpMethod.POST, "/gateway/v1/checkout/sessions", Map.of("amount", 10, "orderId", "X-1",
                "description", "d", "callbackUrl", "https://evil.example.com/cb"), shopkart).status())
                .as("callback host must match").isEqualTo(422);

        String sessionId = session.str("id");
        assertThat(call(HttpMethod.GET, "/gateway/v1/hosted/sessions/" + sessionId, null, null).str("merchantName"))
                .isEqualTo("ShopKart");
        Res hostedInstruments = call(HttpMethod.GET, "/gateway/v1/hosted/instruments", null, bearer(user));
        @SuppressWarnings("unchecked")
        var instruments = (List<Map<String, Object>>) hostedInstruments.get("instruments");
        String instrumentId = String.valueOf(instruments.getFirst().get("id"));

        BigDecimal before = balance(user);
        Res paid = call(HttpMethod.POST, "/gateway/v1/hosted/sessions/" + sessionId + "/pay",
                Map.of("instrumentId", instrumentId), bearer(user));
        assertThat(paid.status()).isEqualTo(200);
        assertThat(paid.map("payment").get("status")).isEqualTo("SUCCESS");
        assertThat(balance(user)).isEqualByComparingTo(before.subtract(new BigDecimal("2499")));
        assertThat(call(HttpMethod.POST, "/gateway/v1/hosted/sessions/" + sessionId + "/pay",
                Map.of("instrumentId", instrumentId), bearer(user)).status()).as("no double pay").isEqualTo(409);

        // signed redirect back to the merchant, verifiable by the merchant backend
        var params = UriComponentsBuilder.fromUriString(paid.str("redirectUrl")).build().getQueryParams();
        String paymentId = params.getFirst("paynexus_payment_id");
        Res verified = call(HttpMethod.POST, "/api/v1/demo-store/verify", Map.of("sessionId", sessionId,
                "paymentId", paymentId, "orderId", orderId, "status", "SUCCESS",
                "signature", params.getFirst("paynexus_signature")), bearer(user));
        assertThat(verified.get("valid")).isEqualTo(true);
        Res tampered = call(HttpMethod.POST, "/api/v1/demo-store/verify", Map.of("sessionId", sessionId,
                "paymentId", paymentId, "orderId", orderId, "status", "SUCCESS", "signature", "deadbeef"), bearer(user));
        assertThat(tampered.get("valid")).isEqualTo(false);

        // merchant server-side confirmation + refunds
        assertThat(call(HttpMethod.GET, "/gateway/v1/payments/" + paymentId, null, shopkart).str("status"))
                .isEqualTo("SUCCESS");
        Res refund = call(HttpMethod.POST, "/gateway/v1/payments/" + paymentId + "/refunds",
                Map.of("amount", 499, "reason", "Partial return"), shopkart);
        assertThat(refund.status()).isEqualTo(201);
        assertThat(call(HttpMethod.POST, "/gateway/v1/payments/" + paymentId + "/refunds",
                Map.of("amount", 5000, "reason", "Too much"), shopkart).status()).isEqualTo(422);
        assertThat(call(HttpMethod.GET, "/gateway/v1/payments/" + paymentId, null, shopkart).str("status"))
                .isEqualTo("PARTIALLY_REFUNDED");
        assertThat(balance(user)).isEqualByComparingTo(before.subtract(new BigDecimal("2000")));

        // simulated issuer decline: amount ending in 01
        String declineOrder = "ORD-" + UUID.randomUUID().toString().substring(0, 8);
        Res declineSession = call(HttpMethod.POST, "/gateway/v1/checkout/sessions",
                Map.of("amount", 1001, "orderId", declineOrder, "description", "Bulb"), shopkart);
        Res declined = call(HttpMethod.POST, "/gateway/v1/hosted/sessions/" + declineSession.str("id") + "/pay",
                Map.of("instrumentId", instrumentId), bearer(user));
        assertThat(declined.map("payment")).containsEntry("status", "FAILED")
                .containsEntry("failureReason", "Payment declined by issuing bank");
        assertThat(declined.get("redirectUrl")).isNull();
        Res back = call(HttpMethod.POST, "/gateway/v1/hosted/sessions/" + declineSession.str("id") + "/return",
                Map.of("status", "FAILED"), bearer(user));
        assertThat(back.str("redirectUrl")).contains("status=FAILED").contains("paynexus_signature=");
    }

    @Test
    void adminInviteOnboardingAndGuards() {
        String admin = login("admin@paynexus.com", ADMIN_PASSWORD);
        String email = "ops-" + UUID.randomUUID().toString().substring(0, 6) + "@paynexus.com";
        Res invite = call(HttpMethod.POST, "/api/v1/admin/invites", Map.of("email", email), bearer(admin));
        assertThat(invite.status()).isEqualTo(201);
        String url = EVENTS.stream().filter(AdminInvited.class::isInstance).map(AdminInvited.class::cast)
                .filter(e -> e.email().equals(email)).findFirst().orElseThrow().inviteUrl();
        String token = UriComponentsBuilder.fromUriString(url).build().getQueryParams().getFirst("token");

        assertThat(call(HttpMethod.GET, "/api/v1/admin-invites/" + token, null, null).str("email")).isEqualTo(email);
        Res accepted = call(HttpMethod.POST, "/api/v1/admin-invites/" + token + "/accept",
                Map.of("fullName", "Ops Admin", "phone", "+91 90000 11111", "password", "Adm1nPass!"), null);
        assertThat(accepted.status()).isEqualTo(201);
        assertThat(accepted.map("user").get("role")).isEqualTo("ADMIN");
        assertThat(call(HttpMethod.POST, "/api/v1/admin-invites/" + token + "/accept",
                Map.of("fullName", "Ops Admin", "phone", "+91 90000 11111", "password", "Adm1nPass!"), null).status())
                .as("invite is single-use").isEqualTo(404);

        String newAdmin = String.valueOf(accepted.map("user").get("id"));
        String me = String.valueOf(call(HttpMethod.GET, "/api/v1/auth/me", null, bearer(admin)).get("id"));
        assertThat(call(HttpMethod.POST, "/api/v1/admin/admins/" + me + "/deactivate", null, bearer(admin)).status())
                .isEqualTo(422);
        assertThat(call(HttpMethod.POST, "/api/v1/admin/admins/" + newAdmin + "/deactivate", null, bearer(admin))
                .str("active")).isEqualTo("false");
        assertThat(call(HttpMethod.POST, "/api/v1/auth/login", Map.of("email", email, "password", "Adm1nPass!"), null)
                .status()).as("deactivated admin cannot sign in").isEqualTo(401);
    }

    @Test
    void merchantOnboardingKeysAndApiAccess() {
        String user = login("demo@paynexus.com", DEMO_PASSWORD);
        String admin = login("admin@paynexus.com", ADMIN_PASSWORD);
        Res applied = call(HttpMethod.POST, "/api/v1/merchants", Map.of("name", "Aarav Books",
                "website", "https://books.example.com", "callbackUrl", "https://books.example.com/paynexus/callback"),
                bearer(user));
        assertThat(applied.status()).isEqualTo(201);
        String merchantId = applied.str("id");
        assertThat(call(HttpMethod.POST, "/api/v1/merchants/" + merchantId + "/keys", null, bearer(user)).status())
                .as("keys need approval").isEqualTo(422);
        assertThat(call(HttpMethod.POST, "/api/v1/admin/merchants/" + merchantId + "/decision",
                Map.of("decision", "APPROVED"), bearer(admin)).str("status")).isEqualTo("ACTIVE");
        Res keys = call(HttpMethod.POST, "/api/v1/merchants/" + merchantId + "/keys", null, bearer(user));
        assertThat(keys.str("apiSecret")).startsWith("sk_test_");

        HttpHeaders merchant = merchantKeys(keys.str("apiKey"), keys.str("apiSecret"));
        Res session = call(HttpMethod.POST, "/gateway/v1/checkout/sessions", Map.of("amount", 99.5, "orderId", "B-1",
                "description", "Book", "callbackUrl", "https://books.example.com/other/path"), merchant);
        assertThat(session.status()).isEqualTo(201);
        assertThat(session.str("callbackUrl")).isEqualTo("https://books.example.com/other/path");

        // rotating keys invalidates the old secret
        call(HttpMethod.POST, "/api/v1/merchants/" + merchantId + "/keys", null, bearer(user));
        assertThat(call(HttpMethod.GET, "/gateway/v1/checkout/sessions/" + session.str("id"), null, merchant).status())
                .isEqualTo(401);
    }
}
