package com.paynexus.notification.internal;

import java.util.Map;

import jakarta.mail.MessagingException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;

@Component
class EmailSender {

    private static final Logger log = LoggerFactory.getLogger(EmailSender.class);

    private final JavaMailSender mailSender;
    private final EmailRenderer renderer;
    private final MailProperties properties;

    EmailSender(JavaMailSender mailSender, EmailRenderer renderer, MailProperties properties) {
        this.mailSender = mailSender;
        this.renderer = renderer;
        this.properties = properties;
    }

    void send(String to, String subject, String template, String tagline, Map<String, String> values) {
        if (!properties.enabled()) {
            log.info("[mail disabled] to={} subject='{}' template={} values={}", to, subject, template, values);
            return;
        }
        try {
            var message = mailSender.createMimeMessage();
            var helper = new MimeMessageHelper(message, false, "UTF-8");
            helper.setFrom(properties.from());
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(renderer.render(template, subject, tagline, values), true);
            mailSender.send(message);
            log.debug("Sent '{}' to {}", subject, to);
        } catch (MessagingException | MailException e) {
            // Email is best-effort: a mail outage must not break business flows.
            log.warn("Could not send '{}' to {}: {}", subject, to, e.getMessage());
        }
    }
}
