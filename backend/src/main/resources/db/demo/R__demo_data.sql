-- Jeu de données de démo, chargé au démarrage par Flyway (migration répétable).
-- Idempotent : peut être rejoué sans créer de doublons.
-- Les vols sont planifiés à partir du jour de la première exécution.

INSERT INTO airport (iata_code, name, city, country) VALUES
    ('CDG', 'Aéroport Paris-Charles de Gaulle', 'Paris', 'France'),
    ('ORY', 'Aéroport Paris-Orly', 'Paris', 'France'),
    ('NCE', 'Aéroport Nice Côte d''Azur', 'Nice', 'France'),
    ('LYS', 'Aéroport Lyon-Saint Exupéry', 'Lyon', 'France'),
    ('TLS', 'Aéroport Toulouse-Blagnac', 'Toulouse', 'France'),
    ('CMN', 'Aéroport Mohammed V', 'Casablanca', 'Maroc'),
    ('LHR', 'London Heathrow Airport', 'Londres', 'Royaume-Uni'),
    ('MAD', 'Aeropuerto Adolfo Suárez Madrid-Barajas', 'Madrid', 'Espagne'),
    ('JFK', 'John F. Kennedy International Airport', 'New York', 'États-Unis')
ON CONFLICT (iata_code) DO NOTHING;

INSERT INTO aircraft (registration, manufacturer, model, seat_capacity, status) VALUES
    ('F-PLA1', 'Airbus', 'A320neo', 186, 'AVAILABLE'),
    ('F-PLA2', 'Airbus', 'A320neo', 186, 'AVAILABLE'),
    ('F-PLA3', 'Airbus', 'A321neo', 220, 'AVAILABLE'),
    ('F-PLB1', 'Boeing', '737-800', 189, 'IN_MAINTENANCE'),
    ('F-PLC1', 'Airbus', 'A350-900', 324, 'AVAILABLE'),
    ('F-PLD1', 'ATR', '72-600', 70, 'OUT_OF_SERVICE')
ON CONFLICT (registration) DO NOTHING;

INSERT INTO pilot (license_number, first_name, last_name, rank, email) VALUES
    ('FR-ATPL-0001', 'Claire', 'Martin', 'CAPTAIN', 'claire.martin@planit.demo'),
    ('FR-ATPL-0002', 'Karim', 'Benali', 'CAPTAIN', 'karim.benali@planit.demo'),
    ('FR-ATPL-0003', 'Sophie', 'Durand', 'CAPTAIN', 'sophie.durand@planit.demo'),
    ('FR-CPL-0004', 'Lucas', 'Petit', 'FIRST_OFFICER', 'lucas.petit@planit.demo'),
    ('FR-CPL-0005', 'Inès', 'Moreau', 'FIRST_OFFICER', 'ines.moreau@planit.demo'),
    ('FR-CPL-0006', 'Thomas', 'Leroy', 'FIRST_OFFICER', 'thomas.leroy@planit.demo'),
    ('FR-CPL-0007', 'Yasmine', 'El Amrani', 'FIRST_OFFICER', 'yasmine.elamrani@planit.demo')
ON CONFLICT (license_number) DO NOTHING;

WITH demo_flight (flight_number, dep, arr, day_offset, dep_time, duration, registration, captain, first_officer, status) AS (
    VALUES
        ('PL101', 'CDG', 'NCE', 0, TIME '07:00', INTERVAL '1 hour 30 minutes', 'F-PLA1', 'FR-ATPL-0001', 'FR-CPL-0004', 'ARRIVED'),
        ('PL102', 'NCE', 'CDG', 0, TIME '10:00', INTERVAL '1 hour 35 minutes', 'F-PLA1', 'FR-ATPL-0001', 'FR-CPL-0004', 'DEPARTED'),
        ('PL201', 'ORY', 'TLS', 0, TIME '08:15', INTERVAL '1 hour 15 minutes', 'F-PLA2', 'FR-ATPL-0002', 'FR-CPL-0005', 'BOARDING'),
        ('PL301', 'CDG', 'CMN', 0, TIME '13:40', INTERVAL '3 hours 5 minutes', 'F-PLA3', 'FR-ATPL-0003', 'FR-CPL-0006', 'SCHEDULED'),
        ('PL401', 'LYS', 'LHR', 0, TIME '16:20', INTERVAL '1 hour 50 minutes', 'F-PLA2', 'FR-ATPL-0002', 'FR-CPL-0007', 'DELAYED'),
        ('PL901', 'CDG', 'JFK', 1, TIME '11:00', INTERVAL '8 hours 30 minutes', 'F-PLC1', 'FR-ATPL-0003', 'FR-CPL-0005', 'SCHEDULED'),
        ('PL501', 'CDG', 'MAD', 1, TIME '09:30', INTERVAL '2 hours', 'F-PLA1', NULL, NULL, 'SCHEDULED'),
        ('PL302', 'CMN', 'CDG', 1, TIME '07:45', INTERVAL '3 hours 10 minutes', 'F-PLA3', 'FR-ATPL-0001', 'FR-CPL-0006', 'SCHEDULED'),
        ('PL601', 'TLS', 'ORY', 2, TIME '18:00', INTERVAL '1 hour 15 minutes', NULL, NULL, NULL, 'CANCELLED')
)
INSERT INTO flight (flight_number, departure_airport_id, arrival_airport_id, scheduled_departure, scheduled_arrival,
                    aircraft_id, captain_id, first_officer_id, status)
SELECT f.flight_number,
       dep.id,
       arr.id,
       (CURRENT_DATE + f.day_offset + f.dep_time) AT TIME ZONE 'Europe/Paris',
       (CURRENT_DATE + f.day_offset + f.dep_time + f.duration) AT TIME ZONE 'Europe/Paris',
       ac.id,
       cpt.id,
       fo.id,
       f.status
FROM demo_flight f
         JOIN airport dep ON dep.iata_code = f.dep
         JOIN airport arr ON arr.iata_code = f.arr
         LEFT JOIN aircraft ac ON ac.registration = f.registration
         LEFT JOIN pilot cpt ON cpt.license_number = f.captain
         LEFT JOIN pilot fo ON fo.license_number = f.first_officer
WHERE NOT EXISTS (SELECT 1 FROM flight existing WHERE existing.flight_number = f.flight_number);
