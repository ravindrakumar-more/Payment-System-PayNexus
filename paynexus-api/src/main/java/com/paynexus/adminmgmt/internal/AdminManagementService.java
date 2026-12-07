package com.paynexus.adminmgmt.internal;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Locale;

import com.paynexus.adminmgmt.AdminInvited;
import com.paynexus.identity.AuthSession;
import com.paynexus.identity.Role;
import com.paynexus.identity.UserAccounts;
import com.paynexus.identity.UserView;
import com.paynexus.shared.Ids;
import com.paynexus.shared.config.PaynexusProperties;
import com.paynexus.shared.crypto.Hashing;
import com.paynexus.shared.error.ApiException;
import com.paynexus.shared.security.AuthenticatedUser;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.UriComponentsBuilder;

@Service
@Transactional
class AdminManagementService {

    private final UserAccounts users;
    private final AdminInviteRepository invites;
    private final ApplicationEventPublisher events;
    private final AdminManagementProperties properties;
    private final PaynexusProperties platform;
    private final Clock clock;

    AdminManagementService(UserAccounts users, AdminInviteRepository invites, ApplicationEventPublisher events,
                           AdminManagementProperties properties, PaynexusProperties platform, Clock clock) {
        this.users = users;
        this.invites = invites;
        this.events = events;
        this.properties = properties;
        this.platform = platform;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    List<UserView> admins() {
        return users.admins();
    }

    UserView deactivate(AuthenticatedUser actor, String userId) {
        UserView target = requireAdmin(userId);
        if (target.id().equals(actor.id())) {
            throw ApiException.unprocessable("cannot_deactivate_self", "You cannot deactivate your own account.");
        }
        if (target.active() && users.activeAdmins().size() <= 1) {
            throw ApiException.unprocessable("last_admin", "At least one active admin is required.");
        }
        return users.setActive(userId, false);
    }

    UserView activate(String userId) {
        requireAdmin(userId);
        return users.setActive(userId, true);
    }

    private UserView requireAdmin(String userId) {
        UserView user = users.require(userId);
        if (user.role() != Role.ADMIN) {
            throw ApiException.notFound("admin_not_found", "Admin not found.");
        }
        return user;
    }

    @Transactional(readOnly = true)
    List<AdminDtos.InviteView> invites() {
        Instant now = clock.instant();
        return invites.findAllByOrderByCreatedAtDesc().stream().map(i -> i.toView(now)).toList();
    }

    AdminDtos.InviteView invite(AuthenticatedUser actor, String rawEmail) {
        String email = rawEmail.trim().toLowerCase(Locale.ROOT);
        if (users.findByEmail(email).isPresent()) {
            throw ApiException.conflict("email_taken", "An account with this email already exists.");
        }
        // A new invite supersedes any earlier pending one for the same address.
        invites.findByEmailAndStatus(email, InviteStatus.PENDING).forEach(AdminInvite::revoke);

        String token = Ids.secret("inv");
        Instant now = clock.instant();
        AdminInvite invite = invites.save(new AdminInvite(Ids.newId("inv"), email, Hashing.sha256Hex(token),
                actor.id(), actor.fullName(), now, now.plus(properties.inviteTtl())));
        String url = UriComponentsBuilder.fromUriString(platform.uiBaseUrl())
                .path("/admin/accept-invite").queryParam("token", token).toUriString();
        events.publishEvent(new AdminInvited(invite.getId(), email, actor.fullName(), url, invite.getExpiresAt()));
        return invite.toView(now);
    }

    void revoke(String inviteId) {
        AdminInvite invite = invites.findById(inviteId)
                .orElseThrow(() -> ApiException.notFound("invite_not_found", "Invite not found."));
        if (invite.effectiveStatus(clock.instant()) != InviteStatus.PENDING) {
            throw ApiException.conflict("invite_not_pending", "Only pending invites can be revoked.");
        }
        invite.revoke();
    }

    @Transactional(readOnly = true)
    AdminDtos.InviteDetails inviteDetails(String token) {
        AdminInvite invite = pendingInvite(token);
        return new AdminDtos.InviteDetails(invite.getEmail(), invite.getInvitedByName(), invite.getExpiresAt());
    }

    AuthSession accept(String token, AdminDtos.AcceptInviteRequest req) {
        AdminInvite invite = pendingInvite(token);
        UserView admin = users.createAdmin(req.fullName(), invite.getEmail(), req.phone().trim(), req.password());
        invite.accept(admin.id(), clock.instant());
        return users.issueSession(admin.id());
    }

    private AdminInvite pendingInvite(String token) {
        return invites.findByTokenHash(Hashing.sha256Hex(token))
                .filter(i -> i.effectiveStatus(clock.instant()) == InviteStatus.PENDING)
                .orElseThrow(() -> ApiException.notFound("invite_not_found",
                        "This invite link is invalid, already used or expired."));
    }
}
