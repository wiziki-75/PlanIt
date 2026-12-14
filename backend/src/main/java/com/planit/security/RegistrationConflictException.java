package com.planit.security;

import com.planit.common.ConflictException;

/** Identifiant ou e-mail déjà utilisé dans Keycloak. {@code field} indique lequel au front. */
public class RegistrationConflictException extends ConflictException {

    private final String field;

    public RegistrationConflictException(String field, String message) {
        super(message);
        this.field = field;
    }

    public String getField() {
        return field;
    }
}
