package com.planit.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

class KeycloakRoleConverterTests {

    private final KeycloakRoleConverter converter = new KeycloakRoleConverter();

    @Test
    void mapsPlanItRealmRolesAndIgnoresKeycloakTechnicalRoles() {
        Jwt jwt = token(Map.of("realm_access",
                Map.of("roles", List.of("planner", "offline_access", "uma_authorization", "default-roles-planit"))));

        assertThat(converter.convert(jwt)).extracting(GrantedAuthority::getAuthority).containsExactly("ROLE_PLANNER");
    }

    @Test
    void aTokenWithoutRealmRolesHasNoAuthority() {
        assertThat(converter.convert(token(Map.of("scope", "openid")))).isEmpty();
    }

    private static Jwt token(Map<String, Object> claims) {
        return Jwt.withTokenValue("token").header("alg", "RS256").claims(c -> c.putAll(claims)).build();
    }
}
