/**
 * Serveur Keycloak (realm planit), vu par le navigateur : identique en développement (npm start) et sous Docker.
 * Le front se connecte avec le client public planit-frontend (identifiant et mot de passe saisis dans PlanIt).
 */
export const KEYCLOAK = {
  url: 'http://localhost:8180',
  realm: 'planit',
  clientId: 'planit-frontend',
} as const;

const OIDC = `${KEYCLOAK.url}/realms/${KEYCLOAK.realm}/protocol/openid-connect`;
export const KEYCLOAK_TOKEN_URL = `${OIDC}/token`;
export const KEYCLOAK_LOGOUT_URL = `${OIDC}/logout`;

/** Rôles du realm qui donnent accès à PlanIt (les autres rôles Keycloak sont ignorés). */
export const APP_ROLES = ['admin', 'planner', 'pilot'] as const;
export type AppRole = (typeof APP_ROLES)[number];
