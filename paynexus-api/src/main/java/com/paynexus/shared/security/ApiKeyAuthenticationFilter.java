package com.paynexus.shared.security;

import java.io.IOException;
import java.util.List;
import java.util.Optional;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Authenticates merchant server-to-server calls on {@code /gateway/v1/**} (except the hosted checkout
 * endpoints) using the {@code X-API-KEY} / {@code X-API-SECRET} header pair.
 */
class ApiKeyAuthenticationFilter extends OncePerRequestFilter {

    static final String API_KEY_HEADER = "X-API-KEY";
    static final String API_SECRET_HEADER = "X-API-SECRET";

    private final ObjectProvider<ApiKeyAuthenticator> authenticator;

    ApiKeyAuthenticationFilter(ObjectProvider<ApiKeyAuthenticator> authenticator) {
        this.authenticator = authenticator;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        return !path.startsWith("/gateway/v1/") || path.startsWith("/gateway/v1/hosted/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String key = request.getHeader(API_KEY_HEADER);
        String secret = request.getHeader(API_SECRET_HEADER);
        if (key == null && secret == null) {
            chain.doFilter(request, response); // falls through to 401 via the entry point
            return;
        }
        Optional<MerchantPrincipal> merchant = Optional.ofNullable(authenticator.getIfAvailable())
                .flatMap(a -> a.authenticate(key, secret));
        if (merchant.isEmpty()) {
            SecurityErrorWriter.write(response, 401, "unauthorized", "Invalid API key or secret.");
            return;
        }
        var authentication = new UsernamePasswordAuthenticationToken(merchant.get(), null,
                List.of(new SimpleGrantedAuthority("ROLE_MERCHANT")));
        SecurityContextHolder.getContext().setAuthentication(authentication);
        chain.doFilter(request, response);
    }
}
