package com.paynexus.identity;

import java.util.List;
import java.util.Optional;

/** Identity's API for other modules. */
public interface UserAccounts {

    Optional<UserView> find(String userId);

    /** @throws com.paynexus.shared.error.ApiException 404 if the user does not exist */
    UserView require(String userId);

    Optional<UserView> findByEmail(String email);

    List<UserView> admins();

    List<UserView> activeAdmins();

    /** Creates an ADMIN account with a verified email. */
    UserView createAdmin(String fullName, String email, String phone, String rawPassword);

    /** Creates a USER account, optionally pre-verified (used for seeding). */
    UserView createUser(String fullName, String email, String phone, String rawPassword, boolean emailVerified);

    UserView setActive(String userId, boolean active);

    AuthSession issueSession(String userId);
}
