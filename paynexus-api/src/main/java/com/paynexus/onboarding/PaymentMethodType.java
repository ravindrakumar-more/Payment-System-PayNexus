package com.paynexus.onboarding;

public enum PaymentMethodType {
    CREDIT_CARD, DEBIT_CARD, UPI;

    public String label() {
        return switch (this) {
            case CREDIT_CARD -> "Credit Card";
            case DEBIT_CARD -> "Debit Card";
            case UPI -> "UPI";
        };
    }
}
