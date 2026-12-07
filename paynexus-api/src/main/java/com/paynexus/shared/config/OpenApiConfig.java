package com.paynexus.shared.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springdoc.core.models.GroupedOpenApi;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class OpenApiConfig {

    @Bean
    OpenAPI paynexusOpenApi() {
        return new OpenAPI()
                .info(new Info().title("PayNexus API").version("v1")
                        .description("Platform API (/api/v1) used by the PayNexus UI and the merchant-facing "
                                + "Payment Gateway API (/gateway/v1)."))
                .components(new Components()
                        .addSecuritySchemes("bearer", new SecurityScheme().type(SecurityScheme.Type.HTTP)
                                .scheme("bearer").bearerFormat("JWT"))
                        .addSecuritySchemes("apiKey", new SecurityScheme().type(SecurityScheme.Type.APIKEY)
                                .in(SecurityScheme.In.HEADER).name("X-API-KEY"))
                        .addSecuritySchemes("apiSecret", new SecurityScheme().type(SecurityScheme.Type.APIKEY)
                                .in(SecurityScheme.In.HEADER).name("X-API-SECRET")))
                .addSecurityItem(new SecurityRequirement().addList("bearer"));
    }

    @Bean
    GroupedOpenApi platformApi() {
        return GroupedOpenApi.builder().group("platform").pathsToMatch("/api/v1/**").build();
    }

    @Bean
    GroupedOpenApi gatewayApi() {
        return GroupedOpenApi.builder().group("gateway").pathsToMatch("/gateway/v1/**")
                .addOpenApiCustomizer(api -> api.addSecurityItem(
                        new SecurityRequirement().addList("apiKey").addList("apiSecret")))
                .build();
    }
}
