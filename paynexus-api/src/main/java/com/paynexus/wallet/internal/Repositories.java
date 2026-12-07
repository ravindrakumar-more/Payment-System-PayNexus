package com.paynexus.wallet.internal;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface WalletRepository extends JpaRepository<Wallet, String> {

    Optional<Wallet> findByUserId(String userId);

    /** Row lock so concurrent payments on one wallet are serialised. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select w from Wallet w where w.userId = :userId")
    Optional<Wallet> lockByUserId(@Param("userId") String userId);

    /** Race-free "create if missing" (two concurrent first-time credits must not collide). */
    @Modifying
    @Query(value = """
            insert into wallets (id, user_id, balance, initial_credit_granted, created_at, updated_at, version)
            values (:id, :userId, 0, false, :now, :now, 0)
            on conflict (user_id) do nothing""", nativeQuery = true)
    int insertIfAbsent(@Param("id") String id, @Param("userId") String userId, @Param("now") Instant now);
}

interface LedgerRepository extends JpaRepository<LedgerEntry, String> {

    List<LedgerEntry> findByUserIdOrderByCreatedAtDesc(String userId);
}

interface FundRequestRepository extends JpaRepository<FundRequest, String> {

    List<FundRequest> findByUserIdOrderByRequestedAtDesc(String userId);

    List<FundRequest> findAllByOrderByRequestedAtDesc();

    List<FundRequest> findByStatusOrderByRequestedAtDesc(FundRequest.Status status);

    boolean existsByUserIdAndStatus(String userId, FundRequest.Status status);

    List<FundRequest> findByStatusAndAutoApproveAtLessThanEqual(FundRequest.Status status, Instant now);
}
