package com.paynexus.shared.security;

import java.time.Clock;
import java.time.Instant;

import com.paynexus.shared.config.PaynexusProperties;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

/** Issues HS256 access tokens for platform users and admins. */
@Service
public class TokenService {

    public static final String ISSUER = "paynexus";

    private final JwtEncoder encoder;
    private final PaynexusProperties properties;
    private final Clock clock;

    TokenService(JwtEncoder encoder, PaynexusProperties properties, Clock clock) {
        this.encoder = encoder;
        this.properties = properties;
        this.clock = clock;
    }

    public IssuedToken issue(String userId, String email, String fullName, String role) {
        Instant now = clock.instant();
        Instant expiresAt = now.plus(properties.security().jwtTtl());
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(ISSUER)
                .subject(userId)
                .issuedAt(now)
                .expiresAt(expiresAt)
                .claim("email", email)
                .claim("name", fullName)
                .claim("role", role)
                .build();
        String token = encoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        return new IssuedToken(token, expiresAt);
    }

    public record IssuedToken(String value, Instant expiresAt) {
    }
}
