-- PLANIT-9 : un pilote peut signaler un problème sur un de ses vols (type FLIGHT_ISSUE).
-- La contrainte de V2 n'avait pas de nom : PostgreSQL l'a nommée crew_request_type_check.
ALTER TABLE crew_request DROP CONSTRAINT crew_request_type_check;
ALTER TABLE crew_request
    ADD CONSTRAINT ck_crew_request_type
        CHECK (type IN ('LEAVE', 'SICK_LEAVE', 'UNAVAILABILITY', 'FLIGHT_ASSIGNMENT', 'FLIGHT_WITHDRAWAL',
                        'FLIGHT_ISSUE'));
