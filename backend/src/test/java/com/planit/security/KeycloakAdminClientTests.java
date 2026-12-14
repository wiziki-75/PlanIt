package com.planit.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.client.RestClient;

class KeycloakAdminClientTests {

    private static final String KC = "http://kc:8180";
    private static final RegistrationRequest JEAN =
            new RegistrationRequest("jean.dupont", "jean@example.com", "Jean", "Dupont", "S3cret!pass");

    private MockRestServiceServer server;
    private KeycloakAdminClient client;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        client = new KeycloakAdminClient(builder, KC, "planit", "planit-backend", "secret");
    }

    private void expectAdminToken() {
        server.expect(requestTo(KC + "/realms/planit/protocol/openid-connect/token"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(content().string(Matchers.containsString("grant_type=client_credentials")))
                .andRespond(withSuccess("{\"access_token\":\"admin-token\"}", MediaType.APPLICATION_JSON));
    }

    @Test
    void createsAnEnabledUserWithItsPassword() {
        expectAdminToken();
        server.expect(requestTo(KC + "/admin/realms/planit/users"))
                .andExpect(header("Authorization", "Bearer admin-token"))
                .andExpect(jsonPath("$.username").value("jean.dupont"))
                .andExpect(jsonPath("$.enabled").value(true))
                .andExpect(jsonPath("$.credentials[0].value").value("S3cret!pass"))
                .andRespond(withStatus(HttpStatus.CREATED));
        client.createUser(JEAN);
        server.verify();
    }

    @Test
    void tellsWhichFieldIsAlreadyUsed() {
        expectAdminToken();
        server.expect(requestTo(KC + "/admin/realms/planit/users"))
                .andRespond(withStatus(HttpStatus.CONFLICT).contentType(MediaType.APPLICATION_JSON)
                        .body("{\"errorMessage\":\"User exists with same email\"}"));
        assertThatThrownBy(() -> client.createUser(JEAN))
                .isInstanceOfSatisfying(RegistrationConflictException.class,
                        e -> assertThat(e.getField()).isEqualTo("email"));
    }

    @Test
    void reportsKeycloakOutagesAs503() {
        server.expect(requestTo(KC + "/realms/planit/protocol/openid-connect/token"))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED));
        assertThatThrownBy(() -> client.createUser(JEAN))
                .isInstanceOfSatisfying(ErrorResponseException.class,
                        e -> assertThat(e.getStatusCode().value()).isEqualTo(503));
    }
}
