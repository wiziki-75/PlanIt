package com.planit.user;

import io.swagger.v3.oas.annotations.media.Schema;

/** Utilisateur tel qu'exposé par l'API. PlanIt ne stocke aucun mot de passe (géré par Keycloak). */
@Schema(name = "User")
public record UserDto(Long id, String lastName, String firstName, String email, UserRole role,
                      @Schema(description = "False: deactivated account, kept with its history") boolean active) {

    public static UserDto from(User user) {
        return new UserDto(user.getId(), user.getLastName(), user.getFirstName(), user.getEmail(), user.getRole(),
                user.isActive());
    }
}