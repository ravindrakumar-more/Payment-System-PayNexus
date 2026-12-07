package com.paynexus.demostore;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import com.paynexus.gateway.CheckoutSessions;
import com.paynexus.gateway.CreateSessionCommand;
import com.paynexus.gateway.PaymentView;
import com.paynexus.gateway.SessionView;
import com.paynexus.shared.Ids;
import com.paynexus.shared.error.ApiException;
import com.paynexus.shared.security.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Demo store (ShopKart)")
@RestController
@RequestMapping("/api/v1/demo-store")
class DemoStoreController {

    record Product(String id, String name, BigDecimal price) {
    }

    record OrderRequest(@NotBlank String productId) {
    }

    record OrderResponse(String orderId, String sessionId, String checkoutUrl) {
    }

    record VerifyRequest(@NotBlank String sessionId, String paymentId, @NotBlank String orderId,
                         @NotBlank String status, @NotBlank String signature) {
    }

    record VerifyResponse(boolean valid, String status, PaymentView payment) {
    }

    static final List<Product> PRODUCTS = List.of(
            new Product("prd_1", "Noise-Cancelling Headphones", new BigDecimal("4999.00")),
            new Product("prd_2", "Mechanical Keyboard", new BigDecimal("2999.00")),
            new Product("prd_3", "Grocery Essentials Pack", new BigDecimal("649.00")),
            new Product("prd_4", "Streaming Premium (1 year)", new BigDecimal("1499.00")),
            new Product("prd_5", "Smart Bulb (always declined — demo)", new BigDecimal("1001.00")));

    private final CheckoutSessions gateway;
    private final String merchantId;

    DemoStoreController(CheckoutSessions gateway,
                        @Value("${paynexus.demo-store.merchant-id:mrc_shopkart}") String merchantId) {
        this.gateway = gateway;
        this.merchantId = merchantId;
    }

    @GetMapping("/products")
    List<Product> products() {
        return PRODUCTS;
    }

    @Operation(summary = "Place an order: ShopKart's backend creates a gateway checkout session")
    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    OrderResponse order(@Valid @RequestBody OrderRequest body) {
        Product product = PRODUCTS.stream().filter(p -> p.id().equals(body.productId())).findFirst()
                .orElseThrow(() -> ApiException.notFound("product_not_found", "Product not found."));
        String orderId = "SK-" + Ids.random(8).toUpperCase();
        SessionView session = gateway.create(merchantId, new CreateSessionCommand(product.price(), "INR", orderId,
                        "ShopKart order " + orderId + " — " + product.name(), CurrentUser.require().email(), null,
                        Map.of("productId", product.id())),
                orderId);
        return new OrderResponse(orderId, session.id(), session.checkoutUrl());
    }

    @Operation(summary = "Verify the signed callback the customer was redirected with")
    @PostMapping("/verify")
    VerifyResponse verify(@Valid @RequestBody VerifyRequest body) {
        String paymentId = body.paymentId() == null ? "" : body.paymentId();
        boolean valid = gateway.verifyCallbackSignature(merchantId, body.sessionId(), paymentId, body.orderId(),
                body.status(), body.signature());
        if (!valid) {
            return new VerifyResponse(false, body.status(), null);
        }
        // Never trust the redirect alone: confirm with the gateway (server-to-server).
        PaymentView payment = paymentId.isEmpty() ? null : gateway.findPayment(merchantId, paymentId).orElse(null);
        return new VerifyResponse(true, payment == null ? body.status() : payment.status(), payment);
    }
}
