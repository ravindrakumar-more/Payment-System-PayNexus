package com.paynexus.adminmgmt.internal;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

interface AdminInviteRepository extends JpaRepository<AdminInvite, String> {

    Optional<AdminInvite> findByTokenHash(String tokenHash);

    List<AdminInvite> findAllByOrderByCreatedAtDesc();

    List<AdminInvite> findByEmailAndStatus(String email, InviteStatus status);
}
