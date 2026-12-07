package com.paynexus.gateway.internal;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface CheckoutSessionRepository extends JpaRepository<CheckoutSession, String> {

    Optional<CheckoutSession> findByMerchantIdAndIdempotencyKey(String merchantId, String idempotencyKey);

    boolean existsByMerchantIdAndOrderId(String merchantId, String orderId);

    /** Serialises concurrent pay attempts on the same session (prevents double charging). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from CheckoutSession s where s.id = :id")
    Optional<CheckoutSession> lockById(@Param("id") String id);
}

interface PaymentRepository extends JpaRepository<Payment, String> {

    List<Payment> findByUserIdOrderByCreatedAtDesc(String userId);

    List<Payment> findAllByOrderByCreatedAtDesc();

    List<Payment> findByMerchantIdAndOrderIdOrderByCreatedAtDesc(String merchantId, String orderId);

    Optional<Payment> findFirstBySessionIdAndStatusOrderByCreatedAtDesc(String sessionId, String status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Payment p where p.id = :id")
    Optional<Payment> lockById(@Param("id") String id);

    /** Amount already spent today on an instrument (successful payments, net of refunds). */
    @Query("""
            select coalesce(sum(p.amount - p.refundedAmount), 0) from Payment p
            where p.instrumentId = :instrumentId and p.status in ('SUCCESS', 'PARTIALLY_REFUNDED')
              and p.createdAt >= :since""")
    BigDecimal spentSince(@Param("instrumentId") String instrumentId, @Param("since") Instant since);
}

interface RefundRepository extends JpaRepository<Refund, String> {

    List<Refund> findByPaymentIdOrderByCreatedAtDesc(String paymentId);

    Optional<Refund> findByPaymentIdAndIdempotencyKey(String paymentId, String idempotencyKey);
}

interface WebhookDeliveryRepository extends JpaRepository<WebhookDelivery, String> {

    @Query("select w from WebhookDelivery w where w.status = 'PENDING' and w.nextAttemptAt <= :now order by w.nextAttemptAt")
    List<WebhookDelivery> due(@Param("now") Instant now, Pageable page);

    List<WebhookDelivery> findTop50ByMerchantIdOrderByCreatedAtDesc(String merchantId);
}
