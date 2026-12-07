package com.paynexus.notification.internal;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * @param enabled when false emails are only logged (handy without a mail server)
 * @param from    sender address
 */
@ConfigurationProperties("paynexus.mail")
record MailProperties(@DefaultValue("true") boolean enabled,
                      @DefaultValue("PayNexus <no-reply@paynexus.local>") String from) {
}
