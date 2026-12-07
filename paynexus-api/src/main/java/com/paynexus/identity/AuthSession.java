package com.paynexus.identity;

import java.time.Instant;

/** Response of register / login / accept-invite: the user plus a bearer access token. */
public record AuthSession(UserView user, String accessToken, Instant expiresAt) {
}
