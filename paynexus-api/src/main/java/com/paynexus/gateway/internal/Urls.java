package com.paynexus.gateway.internal;

import java.net.URI;
import java.util.Locale;

import com.paynexus.shared.error.ApiException;

final class Urls {

    private Urls() {
    }

    /** Validates an absolute http(s) URL and returns it trimmed. */
    static String requireHttpUrl(String value, String field) {
        try {
            URI uri = URI.create(value.trim());
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
            if (!(scheme.equals("http") || scheme.equals("https")) || uri.getHost() == null) {
                throw new IllegalArgumentException();
            }
            return value.trim();
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("invalid_url", field + " must be an absolute http(s) URL.");
        }
    }

    static String host(String url) {
        return URI.create(url).getHost().toLowerCase(Locale.ROOT);
    }
}
