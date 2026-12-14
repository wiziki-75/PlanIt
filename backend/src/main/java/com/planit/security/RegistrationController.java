package com.planit.security;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Inscription publique. La connexion se fait directement auprès de Keycloak (client planit-frontend). */
@RestController
@RequestMapping("/api/auth")
@Tag(name = "Auth")
public class RegistrationController {

    private final KeycloakAdminClient keycloak;

    public RegistrationController(KeycloakAdminClient keycloak) {
        this.keycloak = keycloak;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @SecurityRequirements
    @Operation(summary = "Create an account",
            description = "Public. Creates the account in Keycloak without any PlanIt role: "
                    + "an administrator must then give it the pilot, planner or admin role. "
                    + "409 with a `field` property (username or email) if already used.")
    public void register(@Valid @RequestBody RegistrationRequest request) {
        keycloak.createUser(request);
    }
}
