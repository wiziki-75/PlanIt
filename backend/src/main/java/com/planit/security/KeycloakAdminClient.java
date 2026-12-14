package com.planit.security;

import java.net.URI;
import java.util.List;
import java.util.Map;

import com.planit.common.BusinessRuleException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Création des comptes dans Keycloak (API d'administration), avec le compte de service
 * du client confidentiel planit-backend (rôles realm-management : manage-users, view-users).
 */
@Component
public class KeycloakAdminClient {

    private static final Logger log = LoggerFactory.getLogger(KeycloakAdminClient.class);

    private final RestClient http;
    private final String realm;
    private final String clientId;
    private final String clientSecret;

    @Autowired
    public KeycloakAdminClient(
            @Value("${planit.keycloak.url}") String url,
            @Value("${planit.keycloak.realm}") String realm,
            @Value("${planit.keycloak.admin-client-id}") String clientId,
            @Value("${planit.keycloak.admin-client-secret}") String clientSecret) {
        this(RestClient.builder(), url, realm, clientId, clientSecret);
    }

    KeycloakAdminClient(RestClient.Builder builder, String url, String realm, String clientId, String clientSecret) {
        this.http = builder.baseUrl(url).build();
        this.realm = realm;
        this.clientId = clientId;
        this.clientSecret = clientSecret;
    }

    /** Crée un compte actif, sans rôle PlanIt : un administrateur lui en attribuera un. */
    public void createUser(RegistrationRequest request) {
        try {
            String token = adminToken();
            http.post()
                    .uri("/admin/realms/{realm}/users", realm)
                    .headers(headers -> headers.setBearerAuth(token))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "username", request.username(),
                            "email", request.email(),
                            "firstName", request.firstName(),
                            "lastName", request.lastName(),
                            "enabled", true,
                            "emailVerified", true,
                            "credentials", List.of(Map.of(
                                    "type", "password", "value", request.password(), "temporary", false))))
                    .retrieve()
                    .toBodilessEntity();
        } catch (HttpClientErrorException.Conflict e) {
            // Keycloak : « User exists with same username » ou « User exists with same email »
            if (e.getResponseBodyAsString().contains("email")) {
                throw new RegistrationConflictException("email", "An account with this email already exists");
            }
            throw new RegistrationConflictException("username", "This username is already taken");
        } catch (HttpClientErrorException.BadRequest e) {
            // Par exemple un mot de passe refusé par la politique du realm.
            throw new BusinessRuleException(errorMessage(e));
        } catch (RestClientException e) {
            log.error("Keycloak admin API call failed", e);
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE,
                    "The authentication server is unavailable, try again later");
            problem.setTitle("Service unavailable");
            problem.setType(URI.create("urn:planit:error:keycloak-unavailable"));
            throw new ErrorResponseException(HttpStatus.SERVICE_UNAVAILABLE, problem, e);
        }
    }

    private String adminToken() {
        var form = new LinkedMultiValueMap<String, String>();
        form.add("grant_type", "client_credentials");
        form.add("client_id", clientId);
        form.add("client_secret", clientSecret);
        Map<?, ?> response = http.post()
                .uri("/realms/{realm}/protocol/openid-connect/token", realm)
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form)
                .retrieve()
                .body(Map.class);
        if (response == null || !(response.get("access_token") instanceof String token)) {
            throw new RestClientException("No access token in the Keycloak response");
        }
        return token;
    }

    private static String errorMessage(HttpClientErrorException e) {
        try {
            Map<?, ?> body = e.getResponseBodyAs(Map.class);
            if (body != null && body.get("errorMessage") instanceof String message) {
                return message;
            }
        } catch (RuntimeException ignored) {
            // corps illisible : message générique
        }
        return "The account was refused by the authentication server";
    }
}
