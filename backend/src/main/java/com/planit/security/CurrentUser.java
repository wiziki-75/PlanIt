package com.planit.security;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import com.planit.pilot.Pilot;
import com.planit.pilot.PilotRepository;
import com.planit.user.User;
import com.planit.user.UserRepository;
import com.planit.user.UserRole;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

/**
 * Utilisateur à l'origine de la requête, lu dans le jeton Keycloak.
 * Le compte Keycloak est relié à l'utilisateur PlanIt (table app_user) par son identifiant Keycloak (keycloak_id).
 */
@Component
public class CurrentUser {

    private static final Set<String> KNOWN_ROLES =
            Arrays.stream(UserRole.values()).map(UserRole::name).collect(Collectors.toSet());

    private final UserRepository userRepository;
    private final PilotRepository pilotRepository;

    public CurrentUser(UserRepository userRepository, PilotRepository pilotRepository) {
        this.userRepository = userRepository;
        this.pilotRepository = pilotRepository;
    }

    public List<UserRole> roles() {
        Authentication authentication = authentication();
        if (authentication == null) {
            return List.of();
        }
        return authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .filter(authority -> authority.startsWith("ROLE_"))
                .map(authority -> authority.substring("ROLE_".length()))
                .filter(KNOWN_ROLES::contains)
                .map(UserRole::valueOf)
                .toList();
    }

    public boolean hasRole(UserRole role) {
        return roles().contains(role);
    }

    /** Vrai pour un pilote sans rôle de planification : il n'agit que sur ses propres données. */
    public boolean isPilotOnly() {
        return hasRole(UserRole.PILOT) && !hasRole(UserRole.ADMIN) && !hasRole(UserRole.PLANNER);
    }

    public Optional<String> username() {
        return claim("preferred_username");
    }

    public Optional<String> email() {
        return claim("email");
    }

    public Optional<String> firstName() {
        return claim("given_name");
    }

    public Optional<String> lastName() {
        return claim("family_name");
    }

    /**
     * Utilisateur PlanIt relié au compte Keycloak du jeton.
     * À la première connexion, il est retrouvé par son e-mail puis relié pour de bon par son keycloak_id :
     * un autre compte Keycloak avec la même adresse ne pourra donc pas prendre sa place.
     */
    public Optional<User> user() {
        Optional<String> keycloakId = claim("sub");
        if (keycloakId.isEmpty()) {
            return Optional.empty();
        }
        Optional<User> linked = userRepository.findByKeycloakId(keycloakId.get());
        if (linked.isPresent()) {
            return linked;
        }
        return email()
                .flatMap(userRepository::findByEmailIgnoreCase)
                .filter(user -> user.getKeycloakId() == null)
                .filter(user -> userRepository.linkKeycloakAccount(user.getId(), keycloakId.get()) == 1);
    }

    public Optional<Pilot> pilot() {
        return user().flatMap(user -> pilotRepository.findByUserId(user.getId()));
    }

    /** Profil pilote de l'utilisateur connecté ; 403 s'il n'en a pas. */
    public Pilot requirePilot() {
        return pilot().orElseThrow(() ->
                new AccessDeniedException("No pilot profile is linked to your account"));
    }

    private Optional<String> claim(String name) {
        Authentication authentication = authentication();
        if (authentication != null && authentication.getPrincipal() instanceof Jwt jwt) {
            return Optional.ofNullable(jwt.getClaimAsString(name));
        }
        return Optional.empty();
    }

    private static Authentication authentication() {
        return SecurityContextHolder.getContext().getAuthentication();
    }
}