package com.paynexus.identity.internal;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

import com.paynexus.identity.AuthSession;
import com.paynexus.identity.EmailVerified;
import com.paynexus.identity.Role;
import com.paynexus.identity.UserAccounts;
import com.paynexus.identity.UserView;
import com.paynexus.identity.VerificationEmailRequested;
import com.paynexus.shared.Ids;
import com.paynexus.shared.crypto.Hashing;
import com.paynexus.shared.error.ApiException;
import com.paynexus.shared.security.TokenService;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class IdentityService implements UserAccounts {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokens;
    private final ApplicationEventPublisher events;
    private final IdentityProperties properties;
    private final Clock clock;

    IdentityService(UserRepository users, PasswordEncoder passwordEncoder, TokenService tokens,
                    ApplicationEventPublisher events, IdentityProperties properties, Clock clock) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.tokens = tokens;
        this.events = events;
        this.properties = properties;
        this.clock = clock;
    }

    /* ------------------------------------------------ auth flows */

    AuthSession register(AuthDtos.RegisterRequest req) {
        String email = normalize(req.email());
        if (users.existsByEmail(email)) {
            throw ApiException.conflict("email_taken", "An account with this email already exists.");
        }
        User user = new User(Ids.newId("usr"), req.fullName().trim(), email, req.phone().trim(),
                passwordEncoder.encode(req.password()), Role.USER, clock.instant());
        users.save(user);
        sendVerification(user);
        return session(user);
    }

    @Transactional(readOnly = true)
    AuthSession login(AuthDtos.LoginRequest req) {
        User user = users.findByEmail(normalize(req.email()))
                .filter(u -> passwordEncoder.matches(req.password(), u.getPasswordHash()))
                .orElseThrow(() -> ApiException.unauthorized("Incorrect email or password."));
        if (!user.isActive()) {
            throw ApiException.unauthorized("This account has been deactivated. Contact an administrator.");
        }
        return session(user);
    }

    AuthDtos.VerifyResponse verifyEmail(String token) {
        User user = users.findByVerificationTokenHash(Hashing.sha256Hex(token.trim()))
                .orElseThrow(() -> ApiException.badRequest("invalid_token", "Invalid or expired verification link."));
        Instant now = clock.instant();
        if (user.getVerificationExpiresAt() != null && user.getVerificationExpiresAt().isBefore(now)) {
            throw ApiException.badRequest("invalid_token", "Invalid or expired verification link.");
        }
        user.markVerified(now);
        events.publishEvent(new EmailVerified(user.getId(), user.getFullName(), user.getEmail()));
        return new AuthDtos.VerifyResponse(user.toView(), true);
    }

    void resendVerification(String email) {
        // Always "succeeds" to avoid account enumeration.
        users.findByEmail(normalize(email))
                .filter(u -> !u.isEmailVerified())
                .ifPresent(this::sendVerification);
    }

    private void sendVerification(User user) {
        String token = Ids.secret("vrf");
        Instant now = clock.instant();
        user.newVerificationToken(Hashing.sha256Hex(token), now.plus(properties.verificationTtl()), now);
        events.publishEvent(new VerificationEmailRequested(user.getId(), user.getFullName(), user.getEmail(), token));
    }

    private AuthSession session(User user) {
        TokenService.IssuedToken token = tokens.issue(user.getId(), user.getEmail(), user.getFullName(),
                user.getRole().name());
        return new AuthSession(user.toView(), token.value(), token.expiresAt());
    }

    @Transactional(readOnly = true)
    List<UserView> allUsers() {
        return users.findAllByOrderByCreatedAtDesc().stream().map(User::toView).toList();
    }

    /* ------------------------------------------------ UserAccounts API */

    @Override
    @Transactional(readOnly = true)
    public Optional<UserView> find(String userId) {
        return users.findById(userId).map(User::toView);
    }

    @Override
    @Transactional(readOnly = true)
    public UserView require(String userId) {
        return find(userId).orElseThrow(() -> ApiException.notFound("user_not_found", "User not found."));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<UserView> findByEmail(String email) {
        return users.findByEmail(normalize(email)).map(User::toView);
    }

    @Override
    @Transactional(readOnly = true)
    public List<UserView> admins() {
        return users.findByRoleOrderByCreatedAtAsc(Role.ADMIN).stream().map(User::toView).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<UserView> activeAdmins() {
        return users.findByRoleAndActiveTrue(Role.ADMIN).stream().map(User::toView).toList();
    }

    @Override
    public UserView createAdmin(String fullName, String email, String phone, String rawPassword) {
        return create(fullName, email, phone, rawPassword, Role.ADMIN, true);
    }

    @Override
    public UserView createUser(String fullName, String email, String phone, String rawPassword, boolean verified) {
        return create(fullName, email, phone, rawPassword, Role.USER, verified);
    }

    private UserView create(String fullName, String email, String phone, String rawPassword, Role role,
                            boolean verified) {
        String normalized = normalize(email);
        if (users.existsByEmail(normalized)) {
            throw ApiException.conflict("email_taken", "An account with this email already exists.");
        }
        Instant now = clock.instant();
        User user = new User(Ids.newId("usr"), fullName.trim(), normalized, phone,
                passwordEncoder.encode(rawPassword), role, now);
        if (verified) {
            user.markVerified(now);
        }
        return users.save(user).toView();
    }

    @Override
    public UserView setActive(String userId, boolean active) {
        User user = users.findById(userId)
                .orElseThrow(() -> ApiException.notFound("user_not_found", "User not found."));
        user.setActive(active, clock.instant());
        return user.toView();
    }

    @Override
    @Transactional(readOnly = true)
    public AuthSession issueSession(String userId) {
        return session(users.findById(userId)
                .orElseThrow(() -> ApiException.notFound("user_not_found", "User not found.")));
    }

    private static String normalize(String email) {
        return email == null ? null : email.trim().toLowerCase(Locale.ROOT);
    }
}
