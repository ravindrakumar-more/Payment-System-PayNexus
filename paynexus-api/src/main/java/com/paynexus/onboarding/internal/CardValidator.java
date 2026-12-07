package com.paynexus.onboarding.internal;

import java.time.YearMonth;

import com.paynexus.shared.error.ApiException;

/** Card number / expiry / CVV validation and brand detection. */
final class CardValidator {

    private CardValidator() {
    }

    static String digitsOnly(String value) {
        return value == null ? "" : value.replaceAll("[\\s-]", "");
    }

    static void validate(String pan, String month, String year, String cvv, String holder, YearMonth now) {
        if (holder == null || holder.trim().length() < 3) {
            throw ApiException.badRequest("invalid_card", "Enter the card holder name.");
        }
        if (!pan.matches("\\d{16}")) {
            throw ApiException.badRequest("invalid_card", "Card number must be 16 digits.");
        }
        if (!luhn(pan)) {
            throw ApiException.badRequest("invalid_card", "Card number is invalid (checksum failed).");
        }
        if (month == null || !month.matches("0[1-9]|1[0-2]")) {
            throw ApiException.badRequest("invalid_card", "Expiry month must be 01–12.");
        }
        if (year == null || !year.matches("\\d{4}")) {
            throw ApiException.badRequest("invalid_card", "Expiry year must be 4 digits.");
        }
        if (YearMonth.of(Integer.parseInt(year), Integer.parseInt(month)).isBefore(now)) {
            throw ApiException.badRequest("invalid_card", "Card has expired.");
        }
        if (cvv == null || !cvv.matches("\\d{3,4}")) {
            throw ApiException.badRequest("invalid_card", "CVV must be 3 or 4 digits.");
        }
    }

    static boolean luhn(String digits) {
        int sum = 0;
        boolean dbl = false;
        for (int i = digits.length() - 1; i >= 0; i--) {
            int d = digits.charAt(i) - '0';
            if (dbl) {
                d *= 2;
                if (d > 9) {
                    d -= 9;
                }
            }
            sum += d;
            dbl = !dbl;
        }
        return sum % 10 == 0;
    }

    static String brand(String pan) {
        if (pan.startsWith("4")) {
            return "Visa";
        }
        int two = Integer.parseInt(pan.substring(0, 2));
        int four = Integer.parseInt(pan.substring(0, 4));
        if ((two >= 51 && two <= 55) || (four >= 2221 && four <= 2720)) {
            return "Mastercard";
        }
        if (pan.startsWith("60") || pan.startsWith("65") || pan.startsWith("81") || pan.startsWith("82")
                || pan.startsWith("508")) {
            return "RuPay";
        }
        return "Card";
    }
}
