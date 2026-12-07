package com.paynexus.adminmgmt.internal;

import java.util.List;

import com.paynexus.identity.UserView;
import com.paynexus.shared.security.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Admin · Admin management")
@RestController
@RequestMapping("/api/v1/admin")
class AdminManagementController {

    private final AdminManagementService service;

    AdminManagementController(AdminManagementService service) {
        this.service = service;
    }

    @GetMapping("/admins")
    List<UserView> admins() {
        return service.admins();
    }

    @PostMapping("/admins/{userId}/deactivate")
    UserView deactivate(@PathVariable String userId) {
        return service.deactivate(CurrentUser.require(), userId);
    }

    @PostMapping("/admins/{userId}/activate")
    UserView activate(@PathVariable String userId) {
        return service.activate(userId);
    }

    @GetMapping("/invites")
    List<AdminDtos.InviteView> invites() {
        return service.invites();
    }

    @Operation(summary = "Invite a new admin by email (sends a one-time onboarding link)")
    @PostMapping("/invites")
    @ResponseStatus(HttpStatus.CREATED)
    AdminDtos.InviteView invite(@Valid @RequestBody AdminDtos.InviteRequest request) {
        return service.invite(CurrentUser.require(), request.email());
    }

    @DeleteMapping("/invites/{inviteId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void revoke(@PathVariable String inviteId) {
        service.revoke(inviteId);
    }
}
