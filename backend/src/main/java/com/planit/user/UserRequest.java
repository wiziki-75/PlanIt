package com.planit.user;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Création ou modification d'un utilisateur PlanIt.
 * Pas de mot de passe : la connexion et les mots de passe sont gérés par Keycloak.
 */
@Schema(name = "UserRequest")
public record UserRequest(
        @Schema(example = "Martin") @NotBlank @Size(max = 100) String lastName,
        @Schema(example = "Claire") @NotBlank @Size(max = 100) String firstName,
        @Schema(example = "claire.martin@planit.demo") @NotBlank @Email @Size(max = 150) String email,
        @Schema(example = "PILOT") @NotNull UserRole role) {
}