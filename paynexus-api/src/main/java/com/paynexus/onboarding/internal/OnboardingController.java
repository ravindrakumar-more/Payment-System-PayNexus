package com.paynexus.onboarding.internal;

import java.util.List;

import com.paynexus.onboarding.InstrumentView;
import com.paynexus.shared.security.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Payment methods")
@RestController
@RequestMapping("/api/v1")
class OnboardingController {

    private final OnboardingService service;

    OnboardingController(OnboardingService service) {
        this.service = service;
    }

    @GetMapping("/requests")
    List<OnboardingDtos.RequestView> myRequests() {
        return service.forUser(CurrentUser.id());
    }

    @Operation(summary = "Request a credit card, debit card or UPI handle (admin approval required)")
    @PostMapping("/requests")
    @ResponseStatus(HttpStatus.CREATED)
    OnboardingDtos.RequestView create(@Valid @RequestBody OnboardingDtos.CreateRequest request) {
        return service.create(CurrentUser.id(), request);
    }

    @GetMapping("/instruments")
    List<InstrumentView> myInstruments() {
        return service.activeForUser(CurrentUser.id());
    }
}
