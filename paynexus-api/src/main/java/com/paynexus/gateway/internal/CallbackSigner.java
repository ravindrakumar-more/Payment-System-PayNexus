package com.paynexus.gateway.internal;

import com.paynexus.shared.crypto.Hashing;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * Builds the signed redirect back to the merchant's callback URL:
 * {@code signature = hex(HMAC_SHA256(webhookSecret, sessionId|paymentId|orderId|status))}.
 */
final class CallbackSigner {

    private CallbackSigner() {
    }

    static String sign(String secret, String sessionId, String paymentId, String orderId, String status) {
        return Hashing.hmacSha256Hex(secret, sessionId + "|" + nullToEmpty(paymentId) + "|" + orderId + "|" + status);
    }

    static String redirectUrl(String callbackUrl, String secret, String sessionId, String paymentId, String orderId,
                              String status) {
        return UriComponentsBuilder.fromUriString(callbackUrl)
                .queryParam("paynexus_session_id", sessionId)
                .queryParam("paynexus_payment_id", nullToEmpty(paymentId))
                .queryParam("paynexus_order_id", orderId)
                .queryParam("status", status)
                .queryParam("paynexus_signature", sign(secret, sessionId, paymentId, orderId, status))
                .encode()
                .toUriString();
    }

    private static String nullToEmpty(String s) {
        return s == null ? "" : s;
    }
}
