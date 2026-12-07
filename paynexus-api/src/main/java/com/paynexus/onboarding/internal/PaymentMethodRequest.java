package com.paynexus.onboarding.internal;

import java.math.BigDecimal;
import java.time.Instant;

import com.paynexus.onboarding.PaymentMethodType;
import com.paynexus.shared.jpa.AssignedIdEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "payment_method_requests")
class PaymentMethodRequest extends AssignedIdEntity {

    @Id
    private String id;
    private String userId;
    private String userName;
    private String userEmail;
    @Enumerated(EnumType.STRING)
    private PaymentMethodType type;
    private String cardHolderName;
    /** AES-GCM encrypted PAN. The CVV is validated on submission and never stored. */
    private String cardNumberEnc;
    private String cardLast4;
    private String cardBrand;
    private String expiryMonth;
    private String expiryYear;
    private String upiId;
    private String bankName;
    private BigDecimal dailyLimit;
    @Enumerated(EnumType.STRING)
    private RequestStatus status;
    private String adminNote;
    private boolean autoApproved;
    private Instant requestedAt;
    private Instant decidedAt;
    private String decidedBy;
    @Version
    private long version;

    protected PaymentMethodRequest() {
    }

    static PaymentMethodRequest card(String id, String userId, String userName, String userEmail,
                                     PaymentMethodType type, String holder, String panEnc, String last4,
                                     String brand, String month, String year, String bank, BigDecimal limit,
                                     Instant now) {
        PaymentMethodRequest r = base(id, userId, userName, userEmail, type, bank, limit, now);
        r.cardHolderName = holder;
        r.cardNumberEnc = panEnc;
        r.cardLast4 = last4;
        r.cardBrand = brand;
        r.expiryMonth = month;
        r.expiryYear = year;
        return r;
    }

    static PaymentMethodRequest upi(String id, String userId, String userName, String userEmail, String upiId,
                                    String bank, BigDecimal limit, Instant now) {
        PaymentMethodRequest r = base(id, userId, userName, userEmail, PaymentMethodType.UPI, bank, limit, now);
        r.upiId = upiId;
        return r;
    }

    private static PaymentMethodRequest base(String id, String userId, String userName, String userEmail,
                                             PaymentMethodType type, String bank, BigDecimal limit, Instant now) {
        PaymentMethodRequest r = new PaymentMethodRequest();
        r.id = id;
        r.userId = userId;
        r.userName = userName;
        r.userEmail = userEmail;
        r.type = type;
        r.bankName = bank;
        r.dailyLimit = limit;
        r.status = RequestStatus.PENDING;
        r.requestedAt = now;
        return r;
    }

    void decide(RequestStatus decision, String note, String decidedBy, boolean auto, Instant now) {
        this.status = decision;
        this.adminNote = note;
        this.decidedBy = decidedBy;
        this.autoApproved = auto;
        this.decidedAt = now;
    }

    /** "Visa •• 4242" for cards, the handle for UPI. */
    String displayLabel() {
        return type == PaymentMethodType.UPI ? upiId : cardBrand + " •• " + cardLast4;
    }

    /** Human readable summary used in emails. */
    String summary() {
        return type == PaymentMethodType.UPI
                ? "UPI " + upiId + (bankName == null ? "" : " (" + bankName + ")")
                : cardBrand + " " + type.label() + " ending " + cardLast4 + (bankName == null ? "" : " · " + bankName);
    }

    OnboardingDtos.RequestView toView() {
        String masked = cardLast4 == null ? null : (cardNumberMaskPrefix() + " **** **** " + cardLast4);
        return new OnboardingDtos.RequestView(id, userId, userName, userEmail, type, cardHolderName, cardLast4,
                masked, expiryMonth, expiryYear, upiId, bankName, dailyLimit, status, adminNote, autoApproved,
                requestedAt, decidedAt, decidedBy);
    }

    private String cardNumberMaskPrefix() {
        return switch (cardBrand == null ? "" : cardBrand) {
            case "Visa" -> "4***";
            case "Mastercard" -> "5***";
            case "RuPay" -> "6***";
            default -> "****";
        };
    }

    @Override
    public String getId() {
        return id;
    }

    String getUserId() {
        return userId;
    }

    String getUserName() {
        return userName;
    }

    String getUserEmail() {
        return userEmail;
    }

    PaymentMethodType getType() {
        return type;
    }

    String getBankName() {
        return bankName;
    }

    BigDecimal getDailyLimit() {
        return dailyLimit;
    }

    RequestStatus getStatus() {
        return status;
    }
}
