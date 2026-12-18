package com.planit.security;

import java.util.List;

import com.planit.user.UserRole;
import io.swagger.v3.oas.annotations.media.Schema;

/** Utilisateur connecté : identité Keycloak, rôles et profils PlanIt associés. */
@Schema(name = "Me")
public record MeDto(
        @Schema(example = "claire.martin") String username,
        @Schema(example = "claire.martin@planit.demo") String email,
        String firstName,
        String lastName,
        @Schema(example = "[\"PILOT\"]") List<UserRole> roles,
        @Schema(description = "PlanIt user with the same email, null if none") Long userId,
        @Schema(description = "Pilot profile of this user, null if none") Long pilotId) {
}
