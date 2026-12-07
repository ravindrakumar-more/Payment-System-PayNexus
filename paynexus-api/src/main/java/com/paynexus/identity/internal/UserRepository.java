package com.paynexus.identity.internal;

import java.util.List;
import java.util.Optional;

import com.paynexus.identity.Role;
import org.springframework.data.jpa.repository.JpaRepository;

interface UserRepository extends JpaRepository<User, String> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    Optional<User> findByVerificationTokenHash(String hash);

    List<User> findByRoleOrderByCreatedAtAsc(Role role);

    List<User> findByRoleAndActiveTrue(Role role);

    List<User> findAllByOrderByCreatedAtDesc();
}
