package com.paynexus.adminmgmt.internal;

import java.time.Instant;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

final class AdminDtos {

    private AdminDtos() {
    }

    record InviteRequest(@NotBlank @Email @Size(max = 120) String email) {
    }

    record InviteView(String id, String email, String invitedBy, InviteStatus status, Instant createdAt,
                      Instant expiresAt) {
    }

    record InviteDetails(String email, String invitedBy, Instant expiresAt) {
    }

    record AcceptInviteRequest(
            @NotBlank @Size(min = 3, max = 80) String fullName,
            @NotBlank @Pattern(regexp = "^\\+?[0-9 \\-]{8,20}$", message = "must be a valid phone number") String phone,
            @NotBlank @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d).{8,100}$",
                    message = "must be at least 8 characters and contain a letter and a digit") String password) {
    }
}
