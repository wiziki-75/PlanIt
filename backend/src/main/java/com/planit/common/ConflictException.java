package com.planit.common;

/**
 * Levée quand une demande entre en conflit avec l'état actuel des données
 * (doublon, avion ou pilote déjà occupé sur le créneau…).
 * Traduite en HTTP 409 par {@link GlobalExceptionHandler}.
 */
public class ConflictException extends RuntimeException {

    public ConflictException(String message) {
        super(message);
    }
}
