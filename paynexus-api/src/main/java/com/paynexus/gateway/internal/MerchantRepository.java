package com.paynexus.gateway.internal;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

interface MerchantRepository extends JpaRepository<Merchant, String> {

    Optional<Merchant> findByApiKey(String apiKey);

    List<Merchant> findByOwnerUserIdOrderByCreatedAtDesc(String ownerUserId);

    List<Merchant> findAllByOrderByCreatedAtDesc();

    List<Merchant> findByStatusOrderByCreatedAtDesc(MerchantStatus status);
}
