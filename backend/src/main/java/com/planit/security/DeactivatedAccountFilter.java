package com.planit.security;

import java.io.IOException;

import com.planit.user.User;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Refuse toute requête d'un compte désactivé (403), même avec un jeton Keycloak valide.
 * Le compte et son historique restent en base : un admin peut le réactiver.
 */
final class DeactivatedAccountFilter extends OncePerRequestFilter {

    private final CurrentUser currentUser;

    DeactivatedAccountFilter(CurrentUser currentUser) {
        this.currentUser = currentUser;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        boolean deactivated = currentUser.user().map(User::isActive).map(active -> !active).orElse(false);
        if (deactivated) {
            ProblemResponses.deactivated(response);
            return;
        }
        chain.doFilter(request, response);
    }
}