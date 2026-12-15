-- Un pilote n'est jamais supprimé : il est désactivé et garde son historique de vols.
ALTER TABLE pilot ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE;
