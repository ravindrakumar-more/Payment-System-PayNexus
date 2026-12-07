package com.paynexus.gateway.internal;

import java.util.List;

import com.paynexus.gateway.PaymentView;
import com.paynexus.shared.security.CurrentUser;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Transactions")
@RestController
@RequestMapping("/api/v1")
class TransactionController {

    private final GatewayService gateway;

    TransactionController(GatewayService gateway) {
        this.gateway = gateway;
    }

    @GetMapping("/transactions")
    List<PaymentView> mine() {
        return gateway.forUser(CurrentUser.id());
    }

    @GetMapping("/admin/transactions")
    List<PaymentView> all() {
        return gateway.all();
    }
}
