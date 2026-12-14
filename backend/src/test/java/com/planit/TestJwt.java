package com.planit;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import java.util.Arrays;

import com.planit.user.UserRole;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

/** Jetons Keycloak simulés pour les tests (comptes de démo du realm planit). */
final class TestJwt {

    private TestJwt() {
    }

    static JwtRequestPostProcessor admin() {
        return as("admin.demo", "admin@planit.demo", UserRole.ADMIN);
    }

    static JwtRequestPostProcessor planner() {
        return as("planner.demo", "planner@planit.demo", UserRole.PLANNER);
    }

    /** Claire Martin : pilote, avec un profil pilote dans le jeu de démo. */
    static JwtRequestPostProcessor pilot() {
        return as("claire.martin", "claire.martin@planit.demo", UserRole.PILOT);
    }

    static JwtRequestPostProcessor as(String username, String email, UserRole... roles) {
        return jwt()
                .jwt(token -> token.subject("kc-" + username).claim("preferred_username", username).claim("email", email))
                .authorities(Arrays.stream(roles).map(role -> new SimpleGrantedAuthority("ROLE_" + role))
                        .toArray(GrantedAuthority[]::new));
    }

    /** MockMvc avec la sécurité active, où chaque requête est envoyée par défaut avec ce jeton. */
    static MockMvc mockMvc(WebApplicationContext context, JwtRequestPostProcessor defaultToken) {
        return MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .defaultRequest(get("/").with(defaultToken))
                .build();
    }
}