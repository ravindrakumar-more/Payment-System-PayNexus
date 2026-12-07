package com.paynexus.gateway.internal;

import java.util.List;

import com.paynexus.gateway.CreateSessionCommand;
import com.paynexus.gateway.PaymentView;
import com.paynexus.gateway.SessionView;
import com.paynexus.shared.security.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Merchant server-to-server API. Authenticated with X-API-KEY + X-API-SECRET. */
@Tag(name = "Gateway · Merchant API")
@RestController
@RequestMapping("/gateway/v1")
class GatewayController {

    private final GatewayService gateway;

    GatewayController(GatewayService gateway) {
        this.gateway = gateway;
    }

    @Operation(summary = "Create a checkout session; redirect the customer to checkoutUrl")
    @PostMapping("/checkout/sessions")
    @ResponseStatus(HttpStatus.CREATED)
    SessionView create(@Valid @RequestBody CreateSessionCommand body,
                       @RequestHeader(name = "Idempotency-Key", required = false) String idempotencyKey) {
        return gateway.create(CurrentUser.requireMerchant().merchantId(), body, idempotencyKey);
    }

    @GetMapping("/checkout/sessions/{id}")
    SessionView session(@PathVariable String id) {
        return gateway.getForMerchant(CurrentUser.requireMerchant().merchantId(), id);
    }

    @GetMapping("/payments/{paymentId}")
    PaymentView payment(@PathVariable String paymentId) {
        return gateway.paymentForMerchant(CurrentUser.requireMerchant().merchantId(), paymentId);
    }

    @GetMapping("/payments")
    List<PaymentView> byOrder(@RequestParam String orderId) {
        return gateway.paymentsByOrder(CurrentUser.requireMerchant().merchantId(), orderId);
    }

    @Operation(summary = "Refund a payment fully (omit amount) or partially; credits the customer's wallet")
    @PostMapping("/payments/{paymentId}/refunds")
    @ResponseStatus(HttpStatus.CREATED)
    GatewayDtos.RefundView refund(@PathVariable String paymentId, @Valid @RequestBody GatewayDtos.RefundRequest body,
                                  @RequestHeader(name = "Idempotency-Key", required = false) String idempotencyKey) {
        return gateway.refund(CurrentUser.requireMerchant().merchantId(), paymentId, body, idempotencyKey);
    }

    @GetMapping("/payments/{paymentId}/refunds")
    List<GatewayDtos.RefundView> refunds(@PathVariable String paymentId) {
        return gateway.refunds(CurrentUser.requireMerchant().merchantId(), paymentId);
    }
}
