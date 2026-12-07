package com.paynexus.gateway.internal;

import java.util.List;

import com.paynexus.shared.security.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
class MerchantController {

    private final MerchantService merchants;
    private final WebhookService webhooks;

    MerchantController(MerchantService merchants, WebhookService webhooks) {
        this.merchants = merchants;
        this.webhooks = webhooks;
    }

    @Tag(name = "Developer · Merchant API access")
    @GetMapping("/merchants")
    List<MerchantDtos.MerchantView> mine() {
        return merchants.mine(CurrentUser.id());
    }

    @Tag(name = "Developer · Merchant API access")
    @Operation(summary = "Apply for gateway API access (admin approval required)")
    @PostMapping("/merchants")
    @ResponseStatus(HttpStatus.CREATED)
    MerchantDtos.MerchantView apply(@Valid @RequestBody MerchantDtos.ApplyRequest body) {
        return merchants.apply(CurrentUser.id(), body);
    }

    @Tag(name = "Developer · Merchant API access")
    @PatchMapping("/merchants/{id}")
    MerchantDtos.MerchantView update(@PathVariable String id, @Valid @RequestBody MerchantDtos.UpdateRequest body) {
        return merchants.update(CurrentUser.id(), id, body);
    }

    @Tag(name = "Developer · Merchant API access")
    @Operation(summary = "Generate or rotate API keys — secrets are returned only in this response")
    @PostMapping("/merchants/{id}/keys")
    MerchantDtos.ApiKeys keys(@PathVariable String id) {
        return merchants.generateKeys(CurrentUser.id(), id);
    }

    @Tag(name = "Developer · Merchant API access")
    @GetMapping("/merchants/{id}/webhook-deliveries")
    List<WebhookService.DeliveryView> deliveries(@PathVariable String id) {
        merchants.mine(CurrentUser.id()).stream().filter(m -> m.id().equals(id)).findFirst()
                .orElseThrow(() -> com.paynexus.shared.error.ApiException.notFound("merchant_not_found",
                        "Merchant not found."));
        return webhooks.recent(id);
    }

    @Tag(name = "Admin · Merchants")
    @GetMapping("/admin/merchants")
    List<MerchantDtos.MerchantView> all(@RequestParam(required = false) MerchantStatus status) {
        return merchants.all(status);
    }

    @Tag(name = "Admin · Merchants")
    @Operation(summary = "Approve (ACTIVE), reject or suspend a merchant")
    @PostMapping("/admin/merchants/{id}/decision")
    MerchantDtos.MerchantView decide(@PathVariable String id, @Valid @RequestBody MerchantDtos.DecisionRequest body) {
        return merchants.decide(id, body.decision(), body.adminNote());
    }
}
