package com.planit;

import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import com.jayway.jsonpath.JsonPath;
import com.planit.user.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;

/** Vérifie l'authentification par jeton Keycloak et les droits de chaque rôle. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@Transactional
class SecurityIntegrationTests {

    private static final String NEW_AIRPORT = """
            {"iataCode": "BOD", "name": "Aéroport de Bordeaux-Mérignac", "city": "Bordeaux",
             "country": "France", "timezone": "Europe/Paris"}""";

    @Autowired
    private WebApplicationContext context;

    /** Sans jeton par défaut : chaque test choisit le sien. */
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @Test
    void anonymousCallsAreRejectedWithAProblemDetail() throws Exception {
        mockMvc.perform(get("/api/flights"))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string("WWW-Authenticate", "Bearer"))
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"))
                .andExpect(jsonPath("$.title", is("Unauthorized")))
                .andExpect(jsonPath("$.status", is(401)));
    }

    @Test
    void documentationStaysPublicAndDescribesKeycloakLogin() throws Exception {
        mockMvc.perform(get("/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.components.securitySchemes.keycloak.type", is("oauth2")))
                .andExpect(jsonPath("$.components.securitySchemes.keycloak.flows.authorizationCode.authorizationUrl",
                        is("http://localhost:8180/realms/planit/protocol/openid-connect/auth")))
                .andExpect(jsonPath("$.paths['/api/flights'].post.responses['403']").exists());
        mockMvc.perform(get("/actuator/health")).andExpect(status().isOk());
    }

    @Test
    void everyRoleCanRead() throws Exception {
        mockMvc.perform(get("/api/flights").with(TestJwt.pilot())).andExpect(status().isOk());
        mockMvc.perform(get("/api/aircraft").with(TestJwt.planner())).andExpect(status().isOk());
    }

    @Test
    void aNewAccountWithoutPlanItRoleOnlySeesItself() throws Exception {
        var newcomer = TestJwt.as("nouveau", "nouveau@example.com");
        mockMvc.perform(get("/api/flights").with(newcomer)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/me").with(newcomer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roles.length()", is(0)));
    }

    @Test
    void onlyPlannersAndAdminsCanWrite() throws Exception {
        mockMvc.perform(post("/api/airports").with(TestJwt.pilot())
                        .contentType(MediaType.APPLICATION_JSON).content(NEW_AIRPORT))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.title", is("Forbidden")));
        mockMvc.perform(post("/api/airports").with(TestJwt.planner())
                        .contentType(MediaType.APPLICATION_JSON).content(NEW_AIRPORT))
                .andExpect(status().isCreated());
    }

    @Test
    void onlyAdminsManageUsers() throws Exception {
        mockMvc.perform(get("/api/users").with(TestJwt.planner())).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/users").with(TestJwt.pilot())).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/users").with(TestJwt.admin())).andExpect(status().isOk());
    }

    @Test
    void meLinksTheKeycloakAccountToThePlanItUserByEmail() throws Exception {
        mockMvc.perform(get("/api/me").with(TestJwt.pilot()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username", is("claire.martin")))
                .andExpect(jsonPath("$.roles[0]", is("PILOT")))
                .andExpect(jsonPath("$.userId", notNullValue()))
                .andExpect(jsonPath("$.pilotId", notNullValue()));

        mockMvc.perform(get("/api/me").with(TestJwt.as("someone", "someone@example.com", UserRole.PLANNER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId", nullValue()))
                .andExpect(jsonPath("$.pilotId", nullValue()));
    }

    @Test
    void aPilotManagesOnlyTheirOwnCrewRequests() throws Exception {
        long claire = pilotId("FR-ATPL-0001");
        long karim = pilotId("FR-ATPL-0002");

        String ownRequest = mockMvc.perform(post("/api/crew-requests").with(TestJwt.pilot())
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"pilotId": %d, "type": "LEAVE", "startDate": "2030-01-01", "endDate": "2030-01-05"}"""
                                .formatted(claire)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long requestId = ((Number) JsonPath.read(ownRequest, "$.id")).longValue();

        mockMvc.perform(post("/api/crew-requests").with(TestJwt.pilot())
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"pilotId": %d, "type": "LEAVE", "startDate": "2030-01-01", "endDate": "2030-01-05"}"""
                                .formatted(karim)))
                .andExpect(status().isForbidden());

        // Un pilote ne voit que ses demandes, même en filtrant sur un autre pilote.
        mockMvc.perform(get("/api/crew-requests").param("pilotId", String.valueOf(karim)).with(TestJwt.pilot()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].pilot.id", everyItem(is((int) claire))));

        // Il ne décide pas lui-même de ses demandes.
        mockMvc.perform(post("/api/crew-requests/" + requestId + "/approve").with(TestJwt.pilot()))
                .andExpect(status().isForbidden());
        // Le planificateur non plus : seul l'administrateur répond.
        mockMvc.perform(post("/api/crew-requests/" + requestId + "/approve").with(TestJwt.planner()))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/crew-requests/" + requestId + "/approve").with(TestJwt.admin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("APPROVED")));
    }

    private long pilotId(String licenseNumber) throws Exception {
        String json = mockMvc.perform(get("/api/pilots").with(TestJwt.admin()))
                .andReturn().getResponse().getContentAsString();
        List<Number> ids = JsonPath.read(json, "$[?(@.licenseNumber == '%s')].id".formatted(licenseNumber));
        return ids.getFirst().longValue();
    }
}
