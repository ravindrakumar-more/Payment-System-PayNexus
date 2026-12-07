package com.paynexus.gateway.internal;

import com.paynexus.shared.security.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Endpoints behind the PayNexus hosted checkout page (/pay?session=...). */
@Tag(name = "Gateway · Hosted checkout")
@RestController
@RequestMapping("/gateway/v1/hosted")
class HostedCheckoutController {

    private final GatewayService gateway;

    HostedCheckoutController(GatewayService gateway) {
        this.gateway = gateway;
    }

    @Operation(summary = "Public session summary for the checkout page")
    @GetMapping("/sessions/{id}")
    GatewayDtos.HostedSession session(@PathVariable String id) {
        return gateway.hosted(id);
    }

    @GetMapping("/instruments")
    GatewayDtos.HostedInstruments instruments() {
        return gateway.hostedInstruments(CurrentUser.id());
    }

    @Operation(summary = "Pay the session with one of the signed-in customer's approved instruments")
    @PostMapping("/sessions/{id}/pay")
    GatewayDtos.PayResult pay(@PathVariable String id, @Valid @RequestBody GatewayDtos.PayRequest body) {
        return gateway.pay(CurrentUser.id(), id, body.instrumentId());
    }

    @Operation(summary = "Return to the merchant after a failure or cancel (signed callback URL)")
    @PostMapping("/sessions/{id}/return")
    GatewayDtos.ReturnResult back(@PathVariable String id, @Valid @RequestBody GatewayDtos.ReturnRequest body) {
        return gateway.returnToMerchant(CurrentUser.id(), id, body.status());
    }
}
