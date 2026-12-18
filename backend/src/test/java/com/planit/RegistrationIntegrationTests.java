package com.planit;

import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.planit.security.KeycloakAdminClient;
import com.planit.security.RegistrationConflictException;
import com.planit.security.RegistrationRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

/** Inscription publique : l'API Keycloak est simulée. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class RegistrationIntegrationTests {

    private static final String JEAN = """
            {"username": "jean.dupont", "email": "jean.dupont@example.com", "firstName": "Jean",
             "lastName": "Dupont", "password": "S3cret!pass"}""";

    @Autowired
    private WebApplicationContext context;

    @MockitoBean
    private KeycloakAdminClient keycloak;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @Test
    void anyoneCanRegisterWithoutAToken() throws Exception {
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(JEAN))
                .andExpect(status().isCreated());
        verify(keycloak).createUser(new RegistrationRequest(
                "jean.dupont", "jean.dupont@example.com", "Jean", "Dupont", "S3cret!pass"));
    }

    @Test
    void invalidFormsNeverReachKeycloak() throws Exception {
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username": "j d", "email": "nope", "firstName": "", "lastName": "D",
                                 "password": "short"}"""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.username").exists())
                .andExpect(jsonPath("$.errors.email").exists())
                .andExpect(jsonPath("$.errors.password").exists());
        verify(keycloak, never()).createUser(any());
    }

    @Test
    void aTakenEmailIsAConflictOnTheEmailField() throws Exception {
        doThrow(new RegistrationConflictException("email", "An account with this email already exists"))
                .when(keycloak).createUser(any());
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(JEAN))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.field", is("email")));
    }
}
