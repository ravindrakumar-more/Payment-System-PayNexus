package com.paynexus.shared.security;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ViewControllerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration(proxyBeanMethods = false)
class StaticUiRoutes implements WebMvcConfigurer {

    @Override
    public void addViewControllers(ViewControllerRegistry registry) {
        registry.addViewController("/login").setViewName("forward:/login.html");
        registry.addViewController("/register").setViewName("forward:/register.html");
        registry.addViewController("/verify-email").setViewName("forward:/verify-email.html");
        registry.addViewController("/dashboard").setViewName("forward:/dashboard.html");
        registry.addViewController("/admin").setViewName("forward:/admin.html");
        registry.addViewController("/admin/accept-invite")
                .setViewName("forward:/admin/accept-invite.html");
        registry.addViewController("/checkout").setViewName("forward:/checkout.html");
        registry.addViewController("/checkout/result").setViewName("forward:/checkout/result.html");
        registry.addViewController("/pay").setViewName("forward:/pay.html");
    }
}
