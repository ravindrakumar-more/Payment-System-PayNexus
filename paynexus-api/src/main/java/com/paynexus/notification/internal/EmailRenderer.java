package com.paynexus.notification.internal;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.Year;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.util.StreamUtils;
import org.springframework.web.util.HtmlUtils;

/** Renders {@code templates/email/*.html} into {@code _layout.html}; every value is HTML-escaped. */
@Component
class EmailRenderer {

    private final Map<String, String> cache = new ConcurrentHashMap<>();

    String render(String template, String subject, String tagline, Map<String, String> values) {
        String body = load(template);
        for (var e : values.entrySet()) {
            body = body.replace("{{" + e.getKey() + "}}", escape(e.getValue()));
        }
        return load("_layout")
                .replace("{{SUBJECT}}", escape(subject))
                .replace("{{HEADER_TAGLINE}}", escape(tagline))
                .replace("{{YEAR}}", String.valueOf(Year.now().getValue()))
                .replace("{{BODY}}", body);
    }

    private String load(String name) {
        return cache.computeIfAbsent(name, n -> {
            try (var in = new ClassPathResource("templates/email/" + n + ".html").getInputStream()) {
                return StreamUtils.copyToString(in, StandardCharsets.UTF_8);
            } catch (IOException e) {
                throw new UncheckedIOException("Missing email template " + n, e);
            }
        });
    }

    private static String escape(String value) {
        return value == null ? "" : HtmlUtils.htmlEscape(value, StandardCharsets.UTF_8.name());
    }
}
