package com.paynexus.identity.internal;

import com.paynexus.identity.AuthSession;
import com.paynexus.identity.UserView;
import com.paynexus.shared.security.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Auth")
@RestController
@RequestMapping("/api/v1/auth")
class AuthController {

    private final IdentityService identity;

    AuthController(IdentityService identity) {
        this.identity = identity;
    }

    @Operation(summary = "Register a new user account and email a verification link")
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    AuthSession register(@Valid @RequestBody AuthDtos.RegisterRequest request) {
        return identity.register(request);
    }

    @Operation(summary = "Sign in with email + password")
    @PostMapping("/login")
    AuthSession login(@Valid @RequestBody AuthDtos.LoginRequest request) {
        return identity.login(request);
    }

    @Operation(summary = "Verify email with the one-time token from the email")
    @GetMapping("/verify-email")
    AuthDtos.VerifyResponse verify(@RequestParam String token) {
        return identity.verifyEmail(token);
    }

    @Operation(summary = "Resend the verification email (always 204)")
    @PostMapping("/resend-verification")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void resend(@Valid @RequestBody AuthDtos.ResendRequest request) {
        identity.resendVerification(request.email());
    }

    @Operation(summary = "The signed-in user")
    @GetMapping("/me")
    UserView me() {
        return identity.require(CurrentUser.id());
    }
}
