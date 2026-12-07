package com.paynexus.onboarding.internal;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

interface PaymentInstrumentRepository extends JpaRepository<PaymentInstrument, String> {

    List<PaymentInstrument> findByUserIdAndStatusOrderByApprovedAtDesc(String userId, String status);
}
