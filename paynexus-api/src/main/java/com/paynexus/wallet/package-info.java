/**
 * Wallet module: one wallet per user. Credited with an initial amount when the user's first payment
 * method is approved, topped up via fund requests (admin or auto-approved), debited by gateway payments
 * and credited back by refunds. Every movement is recorded in an append-only ledger.
 */
@org.springframework.modulith.ApplicationModule(displayName = "Wallet")
package com.paynexus.wallet;
