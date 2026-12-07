package com.paynexus.shared.security;

/** The signed-in platform user (from the JWT). */
public record AuthenticatedUser(String id, String email, String fullName, String role) {

    public boolean isAdmin() {
        return "ADMIN".equals(role);
    }
}
