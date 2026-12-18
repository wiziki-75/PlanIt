package com.planit.security;

import java.io.IOException;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;

/**
 * Réponses 401 et 403 au même format Problem Details que les autres erreurs de l'API,
 * pour que le front les affiche comme les autres.
 */
final class ProblemResponses {

    private ProblemResponses() {
    }

    /** 401 : jeton absent, invalide ou expiré. */
    static AuthenticationEntryPoint unauthorized() {
        return (request, response, ex) -> {
            response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer");
            String detail = ex instanceof InvalidBearerTokenException
                    ? "The access token is invalid or expired"
                    : "Authentication with a Keycloak access token is required";
            write(response, HttpStatus.UNAUTHORIZED, "Unauthorized", detail, "urn:planit:error:unauthorized");
        };
    }

    /** 403 : utilisateur connecté, mais sans le rôle nécessaire. */
    static AccessDeniedHandler forbidden() {
        return (request, response, ex) -> write(response, HttpStatus.FORBIDDEN, "Forbidden",
                "Your role does not allow this operation", "urn:planit:error:forbidden");
    }

    /** 403 : compte désactivé par un administrateur. */
    static void deactivated(HttpServletResponse response) throws IOException {
        write(response, HttpStatus.FORBIDDEN, "Forbidden", "This account is deactivated",
                "urn:planit:error:account-deactivated");
    }

    private static void write(HttpServletResponse response, HttpStatus status, String title, String detail,
                              String type) throws IOException {
        response.setStatus(status.value());
        response.setContentType("application/problem+json");
        response.setCharacterEncoding("UTF-8");
        // Textes fixes, sans donnée saisie : pas besoin d'échappement JSON.
        response.getWriter().write("""
                {"type":"%s","title":"%s","status":%d,"detail":"%s"}""".formatted(type, title, status.value(), detail));
    }
}