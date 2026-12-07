package com.paynexus.adminmgmt;

import java.time.Instant;

/** Published when an admin invites someone. {@code inviteUrl} contains the raw one-time token. */
public record AdminInvited(String inviteId, String email, String invitedByName, String inviteUrl, Instant expiresAt) {
}
