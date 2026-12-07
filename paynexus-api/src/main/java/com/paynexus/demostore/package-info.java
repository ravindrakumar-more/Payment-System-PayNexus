/**
 * Demo store module: a tiny built-in merchant ("ShopKart") that plays the role of an external
 * e-commerce backend. It only talks to the gateway through its public {@code CheckoutSessions} API, exactly
 * like a real integration would through HTTP.
 */
@org.springframework.modulith.ApplicationModule(displayName = "Demo Store")
package com.paynexus.demostore;
