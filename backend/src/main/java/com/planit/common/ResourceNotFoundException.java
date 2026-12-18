package com.planit.common;

/**
 * Levée quand une ressource demandée n'existe pas. Traduite en HTTP 404 par {@link GlobalExceptionHandler}.
 */
public class ResourceNotFoundException extends RuntimeException {

    public ResourceNotFoundException(String resource, Object id) {
        super("%s with id %s was not found".formatted(resource, id));
    }
}
