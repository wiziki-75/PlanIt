package com.planit.config;

import java.util.List;
import java.util.Map;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.PathItem;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.IntegerSchema;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.ObjectSchema;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.media.StringSchema;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.responses.ApiResponses;
import io.swagger.v3.oas.models.security.OAuthFlow;
import io.swagger.v3.oas.models.security.OAuthFlows;
import io.swagger.v3.oas.models.security.Scopes;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.tags.Tag;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springdoc.core.customizers.OperationCustomizer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Documentation OpenAPI : Swagger UI sur /swagger-ui.html, JSON sur /api-docs (YAML sur /api-docs.yaml).
 * Les réponses d'erreur (format Problem Details) sont ajoutées automatiquement à chaque opération.
 */
@Configuration
public class OpenApiConfig {

    private static final String PROBLEM_SCHEMA = "ProblemDetail";
    private static final String PROBLEM_REF = "#/components/schemas/" + PROBLEM_SCHEMA;
    private static final String SECURITY_SCHEME = "keycloak";

    @Bean
    OpenAPI planitOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("PlanIt API")
                        .description("""
                                API de planification des vols, des équipages et des avions.

                                Errors use the Problem Details format (RFC 9457): \
                                400 invalid input, 404 unknown resource, 409 conflict with existing data \
                                (duplicate, busy aircraft or pilot, element still in use), \
                                422 business rule violated.

                                **Authentication**: every /api call needs a Keycloak access token. \
                                Click *Authorize*, keep the client id `planit-swagger` and log in \
                                with a demo account (admin.demo / admin, planner.demo / planner, \
                                claire.martin / pilot). Reading is open to every role; \
                                writing needs planner or admin; /api/users needs admin; \
                                a pilot manages only their own crew requests.""")
                        .version("v1"))
                .tags(List.of(
                        new Tag().name("Flights").description("Flight schedule, aircraft and crew assignment"),
                        new Tag().name("Fares").description("Prices and seats sold per cabin class on a flight"),
                        new Tag().name("Aircraft").description("The fleet"),
                        new Tag().name("Aircraft types").description("Aircraft models and their characteristics"),
                        new Tag().name("Maintenances").description("Aircraft maintenance planning"),
                        new Tag().name("Pilots").description("Pilot profiles and qualifications"),
                        new Tag().name("Crew requests")
                                .description("Leave, unavailability and flight requests sent by pilots"),
                        new Tag().name("Airports").description("Airports served"),
                        new Tag().name("Users").description("Application users and their roles"),
                        new Tag().name("Radar").description("Real positions of the flights in progress (OpenSky)"),
                        new Tag().name("Me").description("The connected user"),
                        new Tag().name("Auth").description("Public account creation")));
    }

    /** operationId lisible et unique, par exemple flight_findAll ou crewRequest_approve. */
    @Bean
    OperationCustomizer readableOperationIds() {
        return (operation, handlerMethod) -> {
            String resource = handlerMethod.getBeanType().getSimpleName().replace("Controller", "");
            return operation.operationId(Character.toLowerCase(resource.charAt(0)) + resource.substring(1)
                    + "_" + handlerMethod.getMethod().getName());
        };
    }

    /**
     * Connexion Keycloak depuis Swagger UI (bouton Authorize) et réponses d'erreur possibles
     * de chaque opération, selon sa méthode et son chemin.
     */
    @Bean
    OpenApiCustomizer securityAndProblemResponses(
            @Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri}") String issuerUri) {
        return openApi -> {
            if (openApi.getComponents() == null) {
                openApi.setComponents(new Components());
            }
            openApi.getComponents()
                    .addSchemas(PROBLEM_SCHEMA, problemDetailSchema())
                    .addSecuritySchemes(SECURITY_SCHEME, keycloakScheme(issuerUri));
            openApi.setSecurity(List.of(new SecurityRequirement().addList(SECURITY_SCHEME)));
            addProblemResponses(openApi);
        };
    }

    /** Flux « authorization code » + PKCE de Keycloak, sur le realm planit. */
    private static SecurityScheme keycloakScheme(String issuerUri) {
        String openIdConnect = issuerUri + "/protocol/openid-connect";
        return new SecurityScheme()
                .type(SecurityScheme.Type.OAUTH2)
                .description("Keycloak, realm planit")
                .flows(new OAuthFlows().authorizationCode(new OAuthFlow()
                        .authorizationUrl(openIdConnect + "/auth")
                        .tokenUrl(openIdConnect + "/token")
                        .scopes(new Scopes().addString("openid", "OpenID Connect"))));
    }

    private static void addProblemResponses(OpenAPI openApi) {
        openApi.getPaths().forEach((path, item) ->
                item.readOperationsMap().forEach((method, operation) -> {
                    ApiResponses responses = operation.getResponses();
                    boolean hasBody = operation.getRequestBody() != null;
                    boolean hasParameters = operation.getParameters() != null && !operation.getParameters().isEmpty();
                    if (hasBody || hasParameters) {
                        responses.putIfAbsent("400", problem("Invalid input"));
                    }
                    responses.putIfAbsent("401", problem("Missing, invalid or expired access token"));
                    if (method != PathItem.HttpMethod.GET || path.startsWith("/api/users")
                            || path.startsWith("/api/crew-requests")) {
                        responses.putIfAbsent("403", problem("Role not allowed for this operation"));
                    }
                    if (path.contains("{id}")) {
                        responses.putIfAbsent("404", problem("Resource not found"));
                    }
                    if (method != PathItem.HttpMethod.GET) {
                        responses.putIfAbsent("409", problem("Conflict with existing data"));
                    }
                    if (hasBody) {
                        responses.putIfAbsent("422", problem("Business rule violated"));
                    }
                    responses.putIfAbsent("500", problem("Unexpected error"));
                }));
    }

    private static ApiResponse problem(String description) {
        return new ApiResponse().description(description).content(new Content().addMediaType(
                "application/problem+json", new MediaType().schema(new Schema<>().$ref(PROBLEM_REF))));
    }

    private static Schema<?> problemDetailSchema() {
        Schema<?> errors = new ObjectSchema()
                .description("Invalid fields and their message (validation errors only)")
                .additionalProperties(new StringSchema())
                .example(Map.of("flightNumber", "must not be blank"));
        return new ObjectSchema()
                .description("Error response (RFC 9457 Problem Details)")
                .addProperty("type", new StringSchema().example("urn:planit:error:not-found"))
                .addProperty("title", new StringSchema().example("Resource not found"))
                .addProperty("status", new IntegerSchema().example(404))
                .addProperty("detail", new StringSchema().example("Flight with id 9999 was not found"))
                .addProperty("instance", new StringSchema().example("/api/flights/9999"))
                .addProperty("errors", errors);
    }
}
