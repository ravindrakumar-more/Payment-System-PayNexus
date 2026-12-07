package com.paynexus.identity.internal;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

final class AuthDtos {

    private AuthDtos() {
    }

    static final String PHONE_REGEX = "^\\+?[0-9 \\-]{8,20}$";
    static final String PASSWORD_REGEX = "^(?=.*[A-Za-z])(?=.*\\d).{8,100}$";
    static final String PASSWORD_MESSAGE = "must be at least 8 characters and contain a letter and a digit";

    record RegisterRequest(
            @NotBlank @Size(min = 3, max = 80) String fullName,
            @NotBlank @Email @Size(max = 120) String email,
            @NotBlank @Pattern(regexp = PHONE_REGEX, message = "must be a valid phone number") String phone,
            @NotBlank @Pattern(regexp = PASSWORD_REGEX, message = PASSWORD_MESSAGE) String password) {
    }

    record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {
    }

    record ResendRequest(@NotBlank @Email String email) {
    }

    record VerifyResponse(com.paynexus.identity.UserView user, boolean emailVerified) {
    }
}
