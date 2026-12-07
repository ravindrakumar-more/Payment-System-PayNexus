package com.paynexus.identity.internal;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("paynexus.identity")
record IdentityProperties(@DefaultValue("24h") Duration verificationTtl) {
}
