package com.paynexus.shared.config;

import java.time.Clock;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class TimeConfig {

    /** Injected everywhere "now" is needed so tests can control time. */
    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }
}
