package com.paynexus.adminmgmt.internal;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("paynexus.adminmgmt")
record AdminManagementProperties(@DefaultValue("72h") Duration inviteTtl) {
}
