/**
 * Payment gateway module (merchant-facing, Razorpay/Stripe style): merchant onboarding and API keys,
 * checkout sessions, hosted-checkout payment processing, callback redirects with HMAC signatures,
 * refunds and signed webhooks (outbox + retry).
 */
@org.springframework.modulith.ApplicationModule(displayName = "Payment Gateway")
package com.paynexus.gateway;
