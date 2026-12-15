package com.planit.security;

import java.util.List;

import com.planit.user.UserRole;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * Sécurité de l'API : chaque appel à /api/** doit porter un jeton d'accès Keycloak
 * (en-tête Authorization: Bearer ...). Les droits dépendent des rôles du realm planit.
 *
 * <ul>
 *   <li>Lecture (GET) : tout utilisateur ayant un rôle PlanIt (admin, planner ou pilot).
 *       Un compte tout juste inscrit, sans rôle, n'accède qu'à /api/me.</li>
 *   <li>Utilisateurs (/api/users) : admin uniquement.</li>
 *   <li>Compte désactivé (app_user.active = false) : 403 sur toute l'API.</li>
 *      <li>Mon profil (/api/me/profile) : tout rôle PlanIt, toujours sur son propre profil.</li>
 *   <li>Demandes des pilotes : un pilote gère les siennes ; approuver, refuser ou supprimer : planner ou admin.</li>
 *   <li>Toute autre écriture : planner ou admin.</li>
 * </ul>
 * La documentation (Swagger UI, /api-docs), /actuator/health et l'inscription (POST /api/auth/register)
 * restent publiques.
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private static final String ADMIN = UserRole.ADMIN.name();
    private static final String PLANNER = UserRole.PLANNER.name();
    private static final String PILOT = UserRole.PILOT.name();

    @Bean
    SecurityFilterChain apiSecurity(HttpSecurity http, CurrentUser currentUser) throws Exception {
        http
                // API sans état : pas de session ni de cookie, donc pas de CSRF.
                .csrf(csrf -> csrf.disable())
                .cors(Customizer.withDefaults())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/swagger-ui.html", "/swagger-ui/**", "/api-docs", "/api-docs/**",
                                "/api-docs.yaml", "/actuator/health/**", "/actuator/info", "/error").permitAll()
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/register").permitAll()
                        .requestMatchers("/api/users/**").hasRole(ADMIN)
                        .requestMatchers(HttpMethod.GET, "/api/me").authenticated()
                        // Mon profil : chacun lit et modifie le sien (PLANIT-3).
                        .requestMatchers("/api/me/profile").hasAnyRole(ADMIN, PLANNER, PILOT)
                        .requestMatchers(HttpMethod.GET, "/api/**").hasAnyRole(ADMIN, PLANNER, PILOT)
                        .requestMatchers(HttpMethod.POST, "/api/crew-requests/*/approve",
                                "/api/crew-requests/*/reject").hasAnyRole(ADMIN, PLANNER)
                        .requestMatchers(HttpMethod.DELETE, "/api/crew-requests/**").hasAnyRole(ADMIN, PLANNER)
                        // Création, modification, annulation : un pilote n'agit que sur ses demandes (contrôlé
                        // dans CrewRequestService).
                        .requestMatchers("/api/crew-requests/**").hasAnyRole(ADMIN, PLANNER, PILOT)
                        .requestMatchers("/api/**").hasAnyRole(ADMIN, PLANNER)
                        .anyRequest().denyAll())
                .oauth2ResourceServer(oauth2 -> oauth2
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter()))
                        .authenticationEntryPoint(ProblemResponses.unauthorized())
                        .accessDeniedHandler(ProblemResponses.forbidden()))
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint(ProblemResponses.unauthorized())
                        .accessDeniedHandler(ProblemResponses.forbidden()))
                // Un compte désactivé par un admin n'a plus accès à rien, même avec un jeton valide.
                .addFilterAfter(new DeactivatedAccountFilter(currentUser), AuthorizationFilter.class);
        return http.build();
    }

    /** Rôles lus dans realm_access.roles ; le nom affiché de l'utilisateur est son identifiant Keycloak. */
    static JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(new KeycloakRoleConverter());
        converter.setPrincipalClaimName("preferred_username");
        return converter;
    }

    /** Autorise les appels du front (CORS), y compris l'en-tête Authorization. */
    @Bean
    CorsConfigurationSource corsConfigurationSource(
            @Value("${planit.cors.allowed-origins}") String[] allowedOrigins) {
        CorsConfiguration cors = new CorsConfiguration();
        cors.setAllowedOrigins(List.of(allowedOrigins));
        cors.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        cors.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", cors);
        return source;
    }
}