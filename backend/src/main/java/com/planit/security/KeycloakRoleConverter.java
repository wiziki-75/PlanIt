package com.planit.security;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;

import com.planit.user.UserRole;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

/**
 * Traduit les rôles de realm Keycloak (claim realm_access.roles : admin, planner, pilot)
 * en rôles Spring Security (ROLE_ADMIN, ROLE_PLANNER, ROLE_PILOT).
 * Les rôles techniques de Keycloak (offline_access, uma_authorization…) sont ignorés.
 */
public class KeycloakRoleConverter implements Converter<Jwt, Collection<GrantedAuthority>> {

    private static final Set<String> KNOWN_ROLES = Set.of(
            UserRole.ADMIN.name(), UserRole.PLANNER.name(), UserRole.PILOT.name());

    @Override
    public Collection<GrantedAuthority> convert(Jwt jwt) {
        Map<String, Object> realmAccess = jwt.getClaimAsMap("realm_access");
        if (realmAccess == null || !(realmAccess.get("roles") instanceof List<?> roles)) {
            return List.of();
        }
        return roles.stream()
                .map(role -> String.valueOf(role).toUpperCase())
                .filter(KNOWN_ROLES::contains)
                .map(role -> (GrantedAuthority) new SimpleGrantedAuthority("ROLE_" + role))
                .toList();
    }
}
