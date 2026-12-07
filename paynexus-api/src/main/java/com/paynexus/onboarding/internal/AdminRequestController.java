package com.paynexus.onboarding.internal;

import java.util.List;

import com.paynexus.shared.security.CurrentUser;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Admin · Payment method requests")
@RestController
@RequestMapping("/api/v1/admin/requests")
class AdminRequestController {

    private final OnboardingService service;

    AdminRequestController(OnboardingService service) {
        this.service = service;
    }

    @GetMapping
    List<OnboardingDtos.RequestView> all(@RequestParam(required = false) RequestStatus status) {
        return service.all(status);
    }

    @PostMapping("/{requestId}/decision")
    OnboardingDtos.RequestView decide(@PathVariable String requestId,
                                      @Valid @RequestBody OnboardingDtos.DecisionRequest body) {
        return service.decide(requestId, body.decision(), body.adminNote(), CurrentUser.require().fullName(), false);
    }
}
