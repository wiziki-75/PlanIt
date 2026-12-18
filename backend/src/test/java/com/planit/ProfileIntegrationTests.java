package com.planit;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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

/** PLANIT-3 : chaque utilisateur consulte et corrige son propre profil. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@Transactional
class ProfileIntegrationTests {

    @Autowired
    private WebApplicationContext context;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @Test
    void aPilotSeesHisOwnProfileWithThePilotBlock() throws Exception {
        mockMvc.perform(get("/api/me/profile").with(TestJwt.pilot()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName", is("Claire")))
                .andExpect(jsonPath("$.lastName", is("Martin")))
                .andExpect(jsonPath("$.email", is("claire.martin@planit.demo")))
                .andExpect(jsonPath("$.role", is("PILOT")))
                .andExpect(jsonPath("$.pilot.rank", is("CAPTAIN")))
                .andExpect(jsonPath("$.pilot.birthDate", is("1978-03-14")))
                .andExpect(jsonPath("$.pilot.qualifications", contains("A320neo", "A321neo")));
    }

    @Test
    void anAdminHasNoPilotBlock() throws Exception {
        mockMvc.perform(get("/api/me/profile").with(TestJwt.admin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role", is("ADMIN")))
                .andExpect(jsonPath("$.pilot", nullValue()));
    }

    @Test
    void aPilotChangesHisNameButNotHisEmailNorRole() throws Exception {
        mockMvc.perform(put("/api/me/profile").with(TestJwt.pilot())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName": " Claire ", "lastName": "Martin-Dupont",
                                 "email": "pirate@planit.demo", "role": "ADMIN"}"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName", is("Claire")))
                .andExpect(jsonPath("$.lastName", is("Martin-Dupont")))
                .andExpect(jsonPath("$.email", is("claire.martin@planit.demo")))
                .andExpect(jsonPath("$.role", is("PILOT")));
    }

    @Test
    void anEmptyNameIsRejectedWithTheFieldInError() throws Exception {
        mockMvc.perform(put("/api/me/profile").with(TestJwt.pilot())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName": "Claire", "lastName": " "}"""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.lastName").exists());
    }

    @Test
    void anAnonymousCallIsRejected() throws Exception {
        mockMvc.perform(get("/api/me/profile")).andExpect(status().isUnauthorized());
    }

    @Test
    void anAccountUnknownToPlanItIsForbidden() throws Exception {
        mockMvc.perform(get("/api/me/profile").with(TestJwt.as("ghost", "ghost@planit.demo", UserRole.PILOT)))
                .andExpect(status().isForbidden());
    }
}