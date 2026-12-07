package com.paynexus.shared.security;

import java.io.IOException;
import java.time.Instant;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;

/** Writes the standard {@code ApiError} JSON body from inside the security filter chain. */
final class SecurityErrorWriter {

    private SecurityErrorWriter() {
    }

    static void write(HttpServletResponse response, int status, String code, String message) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write("{\"status\":%d,\"error\":\"%s\",\"code\":\"%s\",\"message\":\"%s\",\"timestamp\":\"%s\"}"
                .formatted(status, HttpStatus.valueOf(status).getReasonPhrase(), code,
                        message.replace("\"", "'"), Instant.now()));
    }
}
