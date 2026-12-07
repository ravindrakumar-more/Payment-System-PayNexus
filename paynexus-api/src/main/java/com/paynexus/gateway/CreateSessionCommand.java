package com.paynexus.gateway;

import java.math.BigDecimal;
import java.util.Map;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Body of {@code POST /gateway/v1/checkout/sessions}. */
public record CreateSessionCommand(
        @NotNull @DecimalMin("1.00") @DecimalMax("1000000.00") @Digits(integer = 7, fraction = 2) BigDecimal amount,
        @Pattern(regexp = "INR", message = "only INR is supported") String currency,
        @NotBlank @Size(max = 64) @Pattern(regexp = "^[A-Za-z0-9_\\-./:]+$",
                message = "may contain letters, digits and _-./: only") String orderId,
        @NotBlank @Size(max = 200) String description,
        @Email @Size(max = 120) String customerEmail,
        @Size(max = 500) String callbackUrl,
        @Size(max = 20) Map<String, String> metadata) {
}
