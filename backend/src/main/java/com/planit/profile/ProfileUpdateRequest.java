package com.planit.profile;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Champs du profil que l'utilisateur peut modifier lui-même. */
@Schema(name = "ProfileUpdateRequest")
public record ProfileUpdateRequest(
        @Schema(example = "Claire") @NotBlank @Size(max = 100) String firstName,
        @Schema(example = "Martin") @NotBlank @Size(max = 100) String lastName) {
}