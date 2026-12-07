package com.paynexus.adminmgmt.internal;

import com.paynexus.identity.AuthSession;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Public endpoints used by the invite link (no JWT yet). */
@Tag(name = "Admin onboarding (public)")
@RestController
@RequestMapping("/api/v1/admin-invites")
class AdminInviteAcceptController {

    private final AdminManagementService service;

    AdminInviteAcceptController(AdminManagementService service) {
        this.service = service;
    }

    @GetMapping("/{token}")
    AdminDtos.InviteDetails details(@PathVariable String token) {
        return service.inviteDetails(token);
    }

    @PostMapping("/{token}/accept")
    @ResponseStatus(HttpStatus.CREATED)
    AuthSession accept(@PathVariable String token, @Valid @RequestBody AdminDtos.AcceptInviteRequest request) {
        return service.accept(token, request);
    }
}
