package com.planit.user;

import io.swagger.v3.oas.annotations.media.Schema;

/** Utilisateur tel qu'exposé par l'API. Le mot de passe n'est jamais renvoyé. */
@Schema(name = "User")
public record UserDto(Long id, String lastName, String firstName, String email, UserRole role) {

    public static UserDto from(User user) {
        return new UserDto(user.getId(), user.getLastName(), user.getFirstName(), user.getEmail(), user.getRole());
    }
}
