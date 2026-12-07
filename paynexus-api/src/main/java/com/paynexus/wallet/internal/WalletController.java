package com.paynexus.wallet.internal;

import java.util.List;

import com.paynexus.shared.security.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Wallet")
@RestController
@RequestMapping("/api/v1")
class WalletController {

    private final WalletService wallets;
    private final FundRequestService fundRequests;

    WalletController(WalletService wallets, FundRequestService fundRequests) {
        this.wallets = wallets;
        this.fundRequests = fundRequests;
    }

    @GetMapping("/wallet")
    WalletDtos.WalletView wallet() {
        return wallets.view(CurrentUser.id());
    }

    @GetMapping("/wallet/ledger")
    List<WalletDtos.LedgerView> ledger() {
        return wallets.ledger(CurrentUser.id());
    }

    @GetMapping("/wallet/fund-requests")
    List<WalletDtos.FundRequestView> myFundRequests() {
        return fundRequests.forUser(CurrentUser.id());
    }

    @Operation(summary = "Request more funds (auto-approved after the configured delay if no admin acts)")
    @PostMapping("/wallet/fund-requests")
    @ResponseStatus(HttpStatus.CREATED)
    WalletDtos.FundRequestView requestFunds(@Valid @RequestBody WalletDtos.CreateFundRequest body) {
        return fundRequests.create(CurrentUser.id(), body);
    }

    @Tag(name = "Admin · Fund requests")
    @GetMapping("/admin/fund-requests")
    List<WalletDtos.FundRequestView> all(@RequestParam(required = false) FundRequest.Status status) {
        return fundRequests.all(status);
    }

    @Tag(name = "Admin · Fund requests")
    @PostMapping("/admin/fund-requests/{id}/decision")
    WalletDtos.FundRequestView decide(@PathVariable String id, @Valid @RequestBody WalletDtos.DecisionRequest body) {
        return fundRequests.decide(id, body.decision(), body.adminNote(), CurrentUser.require().fullName(), false);
    }
}
