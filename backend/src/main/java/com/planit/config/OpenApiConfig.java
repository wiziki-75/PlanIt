package com.planit.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Documentation OpenAPI : Swagger UI sur /swagger-ui.html, JSON sur /api-docs.
 */
@Configuration
public class OpenApiConfig {

    @Bean
    OpenAPI planitOpenApi() {
        return new OpenAPI().info(new Info()
                .title("PlanIt API")
                .description("API de planification des vols, des équipages et des avions")
                .version("v1"));
    }
}
