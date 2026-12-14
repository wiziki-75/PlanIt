-- ---------------------------------------------------------------------------
-- PLANIT-2 / PLANIT-3 : Keycloak gère les mots de passe, PlanIt n'en stocke plus.
-- ---------------------------------------------------------------------------
ALTER TABLE app_user DROP COLUMN password_hash;