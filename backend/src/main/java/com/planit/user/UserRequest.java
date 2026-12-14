package com.planit.user;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Création ou modification d'un utilisateur.
 * Le mot de passe est obligatoire à la création et ignoré en modification (voir l'endpoint dédié).
 */
@Schema(name = "UserRequest")
public record UserRequest(
        @Schema(example = "Martin") @NotBlank @Size(max = 100) String lastName,
        @Schema(example = "Claire") @NotBlank @Size(max = 100) String firstName,
        @Schema(example = "claire.martin@planit.demo") @NotBlank @Email @Size(max = 150) String email,
        @Schema(description = "Required on creation, ignored on update", example = "S3cret!pass",
                accessMode = Schema.AccessMode.WRITE_ONLY)
        @Size(min = 8, max = 72) String password,
        @Schema(example = "PILOT") @NotNull UserRole role) {
}
