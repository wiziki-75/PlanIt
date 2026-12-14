package com.planit.security;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Inscription d'un nouvel utilisateur (formulaire « Créer un compte » du front). */
@Schema(name = "RegistrationRequest")
public record RegistrationRequest(
        @Schema(example = "jean.dupont") @NotBlank @Size(min = 3, max = 50)
        @Pattern(regexp = "[a-zA-Z0-9._-]+", message = "only letters, digits, dot, dash and underscore")
        String username,
        @Schema(example = "jean.dupont@example.com") @NotBlank @Email @Size(max = 150) String email,
        @Schema(example = "Jean") @NotBlank @Size(max = 100) String firstName,
        @Schema(example = "Dupont") @NotBlank @Size(max = 100) String lastName,
        @Schema(example = "S3cret!pass", accessMode = Schema.AccessMode.WRITE_ONLY)
        @NotBlank @Size(min = 8, max = 72) String password) {
}
