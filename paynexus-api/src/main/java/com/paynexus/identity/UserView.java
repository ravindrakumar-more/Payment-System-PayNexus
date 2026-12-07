package com.paynexus.identity;

import java.time.Instant;

/** Read model of a user, safe to expose over the API (no password / token material). */
public record UserView(String id, String fullName, String email, String phone, Role role,
                       boolean emailVerified, boolean active, Instant createdAt) {
}
