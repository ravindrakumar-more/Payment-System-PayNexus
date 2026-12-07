package com.paynexus.identity;

/** Published on registration and on "resend verification". Carries the raw one-time token. */
public record VerificationEmailRequested(String userId, String fullName, String email, String token) {
}
