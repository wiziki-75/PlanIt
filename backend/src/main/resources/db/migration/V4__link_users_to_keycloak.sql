-- ---------------------------------------------------------------------------
-- PLANIT-2 / PLANIT-3 : lien durable entre un utilisateur PlanIt et son compte Keycloak.
-- keycloak_id = identifiant du compte (claim « sub » du jeton), qui ne change jamais.
-- Vide tant que l'utilisateur ne s'est pas connecté : il est alors retrouvé une première fois par son e-mail.
-- ---------------------------------------------------------------------------
ALTER TABLE app_user ADD COLUMN keycloak_id VARCHAR(64) UNIQUE;