-- ---------------------------------------------------------------------------
-- PLANIT-3 : un compte désactivé reste en base (vols, demandes, historique) mais n'a plus accès à PlanIt.
-- ---------------------------------------------------------------------------
ALTER TABLE app_user ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE;