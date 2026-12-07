package com.paynexus.onboarding.internal;

import java.time.Instant;
import java.util.List;

import com.paynexus.onboarding.PaymentMethodType;
import org.springframework.data.jpa.repository.JpaRepository;

interface PaymentMethodRequestRepository extends JpaRepository<PaymentMethodRequest, String> {

    List<PaymentMethodRequest> findByUserIdOrderByRequestedAtDesc(String userId);

    List<PaymentMethodRequest> findAllByOrderByRequestedAtDesc();

    List<PaymentMethodRequest> findByStatusOrderByRequestedAtDesc(RequestStatus status);

    List<PaymentMethodRequest> findByStatusAndRequestedAtBefore(RequestStatus status, Instant cutoff);

    boolean existsByUserIdAndTypeAndStatus(String userId, PaymentMethodType type, RequestStatus status);
}
