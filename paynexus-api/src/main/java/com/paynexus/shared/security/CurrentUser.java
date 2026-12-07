package com.paynexus.shared.security;

import com.paynexus.shared.error.ApiException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;

/** Static accessors for the authenticated principal of the current request. */
public final class CurrentUser {

    private CurrentUser() {
    }

    public static AuthenticatedUser require() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof Jwt jwt) {
            return new AuthenticatedUser(jwt.getSubject(), jwt.getClaimAsString("email"),
                    jwt.getClaimAsString("name"), jwt.getClaimAsString("role"));
        }
        throw ApiException.unauthorized("Sign in required.");
    }

    public static String id() {
        return require().id();
    }

    public static MerchantPrincipal requireMerchant() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof MerchantPrincipal merchant) {
            return merchant;
        }
        throw ApiException.unauthorized("Valid X-API-KEY and X-API-SECRET headers are required.");
    }
}
