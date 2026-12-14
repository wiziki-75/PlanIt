package com.planit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.planit.user.UserRepository;
import com.planit.user.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.context.WebApplicationContext;

/**
 * Lien entre un compte Keycloak et un utilisateur PlanIt : par l'e-mail à la première connexion,
 * puis par le keycloak_id. Pas de @Transactional : le lien est enregistré pour de bon, comme en vrai.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class KeycloakAccountLinkIntegrationTests {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private UserRepository userRepository;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = TestJwt.mockMvc(context, TestJwt.admin());
    }

    @Test
    void theFirstLoginLinksTheAccountFoundByEmail() throws Exception {
        mockMvc.perform(get("/api/me/profile")
                        .with(TestJwt.as("sophie.durand", "sophie.durand@planit.demo", UserRole.PILOT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName", is("Sophie")));

        assertThat(userRepository.findByKeycloakId("kc-sophie.durand"))
                .hasValueSatisfying(user -> assertThat(user.getEmail()).isEqualTo("sophie.durand@planit.demo"));
    }

    @Test
    void aLinkedAccountIsFoundEvenIfItsEmailChangesInKeycloak() throws Exception {
        mockMvc.perform(get("/api/me/profile")
                        .with(TestJwt.as("lucas.petit", "lucas.petit@planit.demo", UserRole.PILOT)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/me/profile")
                        .with(TestJwt.as("lucas.petit", "lucas.new-address@planit.demo", UserRole.PILOT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName", is("Lucas")));
    }

    @Test
    void anotherAccountWithTheSameEmailCannotTakeOverALinkedUser() throws Exception {
        mockMvc.perform(get("/api/me/profile")
                        .with(TestJwt.as("ines.moreau", "ines.moreau@planit.demo", UserRole.PILOT)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/me/profile")
                        .with(TestJwt.as("intruder", "ines.moreau@planit.demo", UserRole.PILOT)))
                .andExpect(status().isForbidden());
    }
}