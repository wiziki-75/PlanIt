-- Vols « en cours » de la démo (carte en direct). Flyway exécute ce script à CHAQUE démarrage de l'API :
-- les horaires sont recalculés à partir de l'heure courante, donc ces vols sont en vol à l'heure de la présentation.
-- (Redémarrer l'API avant une présentation les remet « en plein vol ».)
-- AF006 est un vrai numéro de vol (Paris - New York) : s'il est en vol sur OpenSky, la carte affiche sa position réelle.
-- Les autres (PL...) sont fictifs : leur position est simulée.
DELETE FROM flight WHERE flight_number IN ('PL951', 'AF006', 'PL952', 'PL953', 'PL954');

INSERT INTO flight (flight_number, departure_airport_id, arrival_airport_id, scheduled_departure, scheduled_arrival,
                    aircraft_id, captain_id, first_officer_id, status, delay_minutes)
SELECT f.flight_number, dep.id, arr.id,
       now() - f.elapsed,
       now() - f.elapsed + f.duration,
       ac.id, cpt.id, fo.id, 'DEPARTED', f.delay
FROM (VALUES
          ('AF006', 'CDG', 'JFK', INTERVAL '3 hours',        INTERVAL '8 hours 30 minutes', 'F-PLC1', 'FR-ATPL-0003', 'FR-CPL-0005', 0),
          ('PL952', 'CMN', 'CDG', INTERVAL '1 hour 30 minutes', INTERVAL '3 hours 10 minutes', 'F-PLA3', 'FR-ATPL-0001', 'FR-CPL-0006', 20),
          ('PL953', 'MAD', 'LYS', INTERVAL '40 minutes',     INTERVAL '1 hour 50 minutes',  'F-PLA2', 'FR-ATPL-0002', 'FR-CPL-0007', 0),
          ('PL954', 'NCE', 'LHR', INTERVAL '50 minutes',     INTERVAL '2 hours',            'F-PLA1', NULL, NULL, 0)
     ) AS f (flight_number, dep, arr, elapsed, duration, registration, captain, first_officer, delay)
         JOIN airport dep ON dep.iata_code = f.dep
         JOIN airport arr ON arr.iata_code = f.arr
         JOIN aircraft ac ON ac.registration = f.registration
         LEFT JOIN pilot cpt ON cpt.license_number = f.captain
         LEFT JOIN pilot fo ON fo.license_number = f.first_officer;
