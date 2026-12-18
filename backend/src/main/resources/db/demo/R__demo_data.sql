-- Jeu de données de démo, chargé au démarrage par Flyway (migration répétable).
-- Idempotent : peut être rejoué sans créer de doublons.
-- Les dates (vols, maintenances, demandes) sont calculées à partir du jour de la première exécution.
-- Sur une base existante, les « ON CONFLICT ... DO UPDATE ... WHERE ... IS NULL » complètent
-- les colonnes ajoutées par V2 sans écraser les modifications faites depuis.
-- Mot de passe de tous les utilisateurs de démo : planit

INSERT INTO airport (iata_code, name, city, country, timezone, latitude, longitude) VALUES
                                                                                        ('CDG', 'Aéroport Paris-Charles de Gaulle', 'Paris', 'France', 'Europe/Paris', 49.009722, 2.547778),
                                                                                        ('ORY', 'Aéroport Paris-Orly', 'Paris', 'France', 'Europe/Paris', 48.723333, 2.379444),
                                                                                        ('NCE', 'Aéroport Nice Côte d''Azur', 'Nice', 'France', 'Europe/Paris', 43.665278, 7.215000),
                                                                                        ('LYS', 'Aéroport Lyon-Saint Exupéry', 'Lyon', 'France', 'Europe/Paris', 45.726389, 5.090833),
                                                                                        ('TLS', 'Aéroport Toulouse-Blagnac', 'Toulouse', 'France', 'Europe/Paris', 43.629444, 1.367778),
                                                                                        ('CMN', 'Aéroport Mohammed V', 'Casablanca', 'Maroc', 'Africa/Casablanca', 33.367500, -7.589722),
                                                                                        ('LHR', 'London Heathrow Airport', 'Londres', 'Royaume-Uni', 'Europe/London', 51.470000, -0.454167),
                                                                                        ('MAD', 'Aeropuerto Adolfo Suárez Madrid-Barajas', 'Madrid', 'Espagne', 'Europe/Madrid', 40.472222, -3.560833),
                                                                                        ('JFK', 'John F. Kennedy International Airport', 'New York', 'États-Unis', 'America/New_York', 40.639722, -73.778889),
                                                                                        ('BOD', 'Aéroport de Bordeaux-Mérignac', 'Bordeaux', 'France', 'Europe/Paris', 44.828333, -0.715556),
                                                                                        ('MRS', 'Aéroport Marseille Provence', 'Marseille', 'France', 'Europe/Paris', 43.436667, 5.215000),
                                                                                        ('NTE', 'Aéroport Nantes Atlantique', 'Nantes', 'France', 'Europe/Paris', 47.153056, -1.610833),
                                                                                        ('LIL', 'Aéroport de Lille', 'Lille', 'France', 'Europe/Paris', 50.561944, 3.089444),
                                                                                        ('SXB', 'Aéroport de Strasbourg-Entzheim', 'Strasbourg', 'France', 'Europe/Paris', 48.538333, 7.628333),
                                                                                        ('MPL', 'Aéroport Montpellier-Méditerranée', 'Montpellier', 'France', 'Europe/Paris', 43.576111, 3.963056),
                                                                                        ('AJA', 'Aéroport Ajaccio Napoléon Bonaparte', 'Ajaccio', 'France', 'Europe/Paris', 41.923611, 8.802778),
                                                                                        ('BIA', 'Aéroport de Bastia-Poretta', 'Bastia', 'France', 'Europe/Paris', 42.552778, 9.483611),
                                                                                        ('AMS', 'Amsterdam Airport Schiphol', 'Amsterdam', 'Pays-Bas', 'Europe/Amsterdam', 52.308056, 4.764167),
                                                                                        ('BRU', 'Brussels Airport', 'Bruxelles', 'Belgique', 'Europe/Brussels', 50.901389, 4.484444),
                                                                                        ('FRA', 'Flughafen Frankfurt am Main', 'Francfort', 'Allemagne', 'Europe/Berlin', 50.033333, 8.570556),
                                                                                        ('MUC', 'Flughafen München', 'Munich', 'Allemagne', 'Europe/Berlin', 48.353889, 11.786111),
                                                                                        ('GVA', 'Aéroport de Genève', 'Genève', 'Suisse', 'Europe/Zurich', 46.238056, 6.109167),
                                                                                        ('ZRH', 'Flughafen Zürich', 'Zurich', 'Suisse', 'Europe/Zurich', 47.464722, 8.549167),
                                                                                        ('FCO', 'Aeroporto di Roma-Fiumicino', 'Rome', 'Italie', 'Europe/Rome', 41.800278, 12.238889),
                                                                                        ('MXP', 'Aeroporto di Milano-Malpensa', 'Milan', 'Italie', 'Europe/Rome', 45.630556, 8.728056),
                                                                                        ('BCN', 'Aeropuerto de Barcelona-El Prat', 'Barcelone', 'Espagne', 'Europe/Madrid', 41.297078, 2.078464),
                                                                                        ('LIS', 'Aeroporto Humberto Delgado', 'Lisbonne', 'Portugal', 'Europe/Lisbon', 38.774167, -9.134167),
                                                                                        ('DUB', 'Dublin Airport', 'Dublin', 'Irlande', 'Europe/Dublin', 53.421389, -6.270000),
                                                                                        ('ATH', 'Aéroport international d''Athènes', 'Athènes', 'Grèce', 'Europe/Athens', 37.936389, 23.947222),
                                                                                        ('IST', 'İstanbul Havalimanı', 'Istanbul', 'Turquie', 'Europe/Istanbul', 41.262222, 28.727778),
                                                                                        ('RAK', 'Aéroport Marrakech-Ménara', 'Marrakech', 'Maroc', 'Africa/Casablanca', 31.606944, -8.036389),
                                                                                        ('TUN', 'Aéroport Tunis-Carthage', 'Tunis', 'Tunisie', 'Africa/Tunis', 36.851000, 10.227200),
                                                                                        ('ALG', 'Aéroport d''Alger Houari-Boumédiène', 'Alger', 'Algérie', 'Africa/Algiers', 36.691000, 3.215400),
                                                                                        ('DSS', 'Aéroport Blaise-Diagne', 'Dakar', 'Sénégal', 'Africa/Dakar', 14.670000, -17.073300),
                                                                                        ('DXB', 'Dubai International Airport', 'Dubaï', 'Émirats arabes unis', 'Asia/Dubai', 25.252778, 55.364444),
                                                                                        ('YUL', 'Aéroport Montréal-Trudeau', 'Montréal', 'Canada', 'America/Toronto', 45.470556, -73.740833),
                                                                                        ('LAX', 'Los Angeles International Airport', 'Los Angeles', 'États-Unis', 'America/Los_Angeles', 33.942500, -118.408056),
                                                                                        ('PTP', 'Aéroport Guadeloupe Pôle Caraïbes', 'Pointe-à-Pitre', 'Guadeloupe', 'America/Guadeloupe', 16.265278, -61.531667),
                                                                                        ('FDF', 'Aéroport Martinique Aimé-Césaire', 'Fort-de-France', 'Martinique', 'America/Martinique', 14.591111, -60.995833),
                                                                                        ('RUN', 'Aéroport de La Réunion Roland-Garros', 'Saint-Denis', 'La Réunion', 'Indian/Reunion', -20.887778, 55.510278),
                                                                                        ('HND', 'Aéroport de Tokyo-Haneda', 'Tokyo', 'Japon', 'Asia/Tokyo', 35.553333, 139.781111)
    ON CONFLICT (iata_code) DO UPDATE
                                   SET timezone  = EXCLUDED.timezone,
                                   latitude  = EXCLUDED.latitude,
                                   longitude = EXCLUDED.longitude
                               WHERE airport.latitude IS NULL;

INSERT INTO aircraft_type (name, manufacturer, seat_count, hourly_fuel_consumption, range_km) VALUES
                                                                                                  ('A320neo', 'Airbus', 186, 2600, 6300),
                                                                                                  ('A321neo', 'Airbus', 220, 2900, 7400),
                                                                                                  ('A350-900', 'Airbus', 324, 7300, 15000),
                                                                                                  ('737-800', 'Boeing', 189, 3100, 5400),
                                                                                                  ('72-600', 'ATR', 70, 900, 1500)
    ON CONFLICT ON CONSTRAINT uk_aircraft_type_name DO UPDATE
                                                           SET hourly_fuel_consumption = EXCLUDED.hourly_fuel_consumption,
                                                           range_km                = EXCLUDED.range_km
                                                       WHERE aircraft_type.range_km IS NULL;

INSERT INTO aircraft (registration, aircraft_type_id, in_service_date, flight_hours, active)
SELECT a.registration, t.id, a.in_service_date, a.flight_hours, a.active
FROM (VALUES
          ('F-PLA1', 'Airbus', 'A320neo', DATE '2019-04-12', 21450.5, TRUE),
          ('F-PLA2', 'Airbus', 'A320neo', DATE '2020-09-03', 16820.0, TRUE),
          ('F-PLA3', 'Airbus', 'A321neo', DATE '2022-02-21', 9310.0, TRUE),
          ('F-PLB1', 'Boeing', '737-800', DATE '2012-06-30', 48210.5, TRUE),
          ('F-PLC1', 'Airbus', 'A350-900', DATE '2021-11-15', 14205.0, TRUE),
          ('F-PLD1', 'ATR', '72-600', DATE '2010-03-08', 39870.0, FALSE)
     ) AS a (registration, manufacturer, model, in_service_date, flight_hours, active)
         JOIN aircraft_type t ON t.manufacturer = a.manufacturer AND t.name = a.model
    ON CONFLICT (registration) DO UPDATE
                                      SET in_service_date = EXCLUDED.in_service_date,
                                      flight_hours    = EXCLUDED.flight_hours
                                  WHERE aircraft.in_service_date IS NULL;

INSERT INTO app_user (last_name, first_name, email, role) VALUES
                                                              ('Demo', 'Admin', 'admin@planit.demo', 'ADMIN'),
                                                              ('Demo', 'Planner', 'planner@planit.demo', 'PLANNER'),
                                                              ('Martin', 'Claire', 'claire.martin@planit.demo', 'PILOT'),
                                                              ('Benali', 'Karim', 'karim.benali@planit.demo', 'PILOT'),
                                                              ('Durand', 'Sophie', 'sophie.durand@planit.demo', 'PILOT'),
                                                              ('Petit', 'Lucas', 'lucas.petit@planit.demo', 'PILOT'),
                                                              ('Moreau', 'Inès', 'ines.moreau@planit.demo', 'PILOT'),
                                                              ('Leroy', 'Thomas', 'thomas.leroy@planit.demo', 'PILOT'),
                                                              ('El Amrani', 'Yasmine', 'yasmine.elamrani@planit.demo', 'PILOT')
    ON CONFLICT (email) DO NOTHING;

INSERT INTO pilot (user_id, license_number, birth_date, rank, medical_expiry_date, flight_hours)
SELECT u.id, p.license_number, p.birth_date, p.rank, CURRENT_DATE + p.medical_days, p.flight_hours
FROM (VALUES
          ('claire.martin@planit.demo', 'FR-ATPL-0001', DATE '1978-03-14', 'CAPTAIN', 240, 14250.0),
          ('karim.benali@planit.demo', 'FR-ATPL-0002', DATE '1982-11-02', 'CAPTAIN', 180, 11870.5),
          ('sophie.durand@planit.demo', 'FR-ATPL-0003', DATE '1975-07-22', 'CAPTAIN', 320, 17630.0),
          ('lucas.petit@planit.demo', 'FR-CPL-0004', DATE '1994-01-09', 'FIRST_OFFICER', 300, 2840.0),
          ('ines.moreau@planit.demo', 'FR-CPL-0005', DATE '1991-05-27', 'FIRST_OFFICER', 150, 4120.5),
          ('thomas.leroy@planit.demo', 'FR-CPL-0006', DATE '1996-09-18', 'FIRST_OFFICER', 20, 1960.0),
          ('yasmine.elamrani@planit.demo', 'FR-CPL-0007', DATE '1993-12-04', 'FIRST_OFFICER', 270, 3315.0)
     ) AS p (email, license_number, birth_date, rank, medical_days, flight_hours)
         JOIN app_user u ON u.email = p.email
    ON CONFLICT (license_number) DO UPDATE
                                        SET birth_date          = EXCLUDED.birth_date,
                                        medical_expiry_date = EXCLUDED.medical_expiry_date,
                                        flight_hours        = EXCLUDED.flight_hours
                                    WHERE pilot.birth_date IS NULL;

INSERT INTO pilot_qualification (pilot_id, aircraft_type_id)
SELECT p.id, t.id
FROM (VALUES
          ('FR-ATPL-0001', 'A320neo'), ('FR-ATPL-0001', 'A321neo'),
          ('FR-ATPL-0002', 'A320neo'), ('FR-ATPL-0002', '737-800'),
          ('FR-ATPL-0003', 'A320neo'), ('FR-ATPL-0003', 'A321neo'), ('FR-ATPL-0003', 'A350-900'),
          ('FR-CPL-0004', 'A320neo'),
          ('FR-CPL-0005', 'A320neo'), ('FR-CPL-0005', 'A350-900'),
          ('FR-CPL-0006', 'A320neo'), ('FR-CPL-0006', 'A321neo'),
          ('FR-CPL-0007', 'A320neo'), ('FR-CPL-0007', '72-600')
     ) AS q (license_number, type_name)
         JOIN pilot p ON p.license_number = q.license_number
         JOIN aircraft_type t ON t.name = q.type_name
    ON CONFLICT DO NOTHING;

WITH demo_flight (flight_number, dep, arr, day_offset, dep_time, duration, registration, captain, first_officer, status, delay) AS (
    VALUES
        ('PL101', 'CDG', 'NCE', 0, TIME '07:00', INTERVAL '1 hour 30 minutes', 'F-PLA1', 'FR-ATPL-0001', 'FR-CPL-0004', 'ARRIVED', 0),
        ('PL102', 'NCE', 'CDG', 0, TIME '10:00', INTERVAL '1 hour 35 minutes', 'F-PLA1', 'FR-ATPL-0001', 'FR-CPL-0004', 'DEPARTED', 0),
        ('PL201', 'ORY', 'TLS', 0, TIME '08:15', INTERVAL '1 hour 15 minutes', 'F-PLA2', 'FR-ATPL-0002', 'FR-CPL-0005', 'BOARDING', 0),
        ('PL301', 'CDG', 'CMN', 0, TIME '13:40', INTERVAL '3 hours 5 minutes', 'F-PLA3', 'FR-ATPL-0003', 'FR-CPL-0006', 'SCHEDULED', 0),
        ('PL401', 'LYS', 'LHR', 0, TIME '16:20', INTERVAL '1 hour 50 minutes', 'F-PLA2', 'FR-ATPL-0002', 'FR-CPL-0007', 'DELAYED', 35),
        ('PL901', 'CDG', 'JFK', 1, TIME '11:00', INTERVAL '8 hours 30 minutes', 'F-PLC1', 'FR-ATPL-0003', 'FR-CPL-0005', 'SCHEDULED', 0),
        ('PL501', 'CDG', 'MAD', 1, TIME '09:30', INTERVAL '2 hours', 'F-PLA1', NULL, NULL, 'SCHEDULED', 0),
        ('PL302', 'CMN', 'CDG', 1, TIME '07:45', INTERVAL '3 hours 10 minutes', 'F-PLA3', 'FR-ATPL-0001', 'FR-CPL-0006', 'SCHEDULED', 0),
        ('PL601', 'TLS', 'ORY', 2, TIME '18:00', INTERVAL '1 hour 15 minutes', NULL, NULL, NULL, 'CANCELLED', 0)
)
INSERT INTO flight (flight_number, departure_airport_id, arrival_airport_id, scheduled_departure, scheduled_arrival,
                    aircraft_id, captain_id, first_officer_id, status, delay_minutes)
SELECT f.flight_number,
       dep.id,
       arr.id,
       (CURRENT_DATE + f.day_offset + f.dep_time) AT TIME ZONE 'Europe/Paris',
       (CURRENT_DATE + f.day_offset + f.dep_time + f.duration) AT TIME ZONE 'Europe/Paris',
       ac.id,
       cpt.id,
       fo.id,
       f.status,
       f.delay
FROM demo_flight f
         JOIN airport dep ON dep.iata_code = f.dep
         JOIN airport arr ON arr.iata_code = f.arr
         LEFT JOIN aircraft ac ON ac.registration = f.registration
         LEFT JOIN pilot cpt ON cpt.license_number = f.captain
         LEFT JOIN pilot fo ON fo.license_number = f.first_officer
WHERE NOT EXISTS (SELECT 1 FROM flight existing WHERE existing.flight_number = f.flight_number);

-- Base existante : le vol retardé de la démo reçoit son retard.
UPDATE flight SET delay_minutes = 35
WHERE flight_number = 'PL401' AND status = 'DELAYED' AND delay_minutes = 0;

INSERT INTO fare (flight_id, cabin_class, price, seats_sold)
SELECT f.id, v.cabin_class, v.price, v.seats_sold
FROM (VALUES
          ('PL101', 'ECONOMY', 89.00, 150), ('PL101', 'BUSINESS', 290.00, 12),
          ('PL102', 'ECONOMY', 95.00, 160), ('PL102', 'BUSINESS', 310.00, 14),
          ('PL201', 'ECONOMY', 69.00, 120),
          ('PL301', 'ECONOMY', 159.00, 180), ('PL301', 'BUSINESS', 520.00, 20),
          ('PL401', 'ECONOMY', 119.00, 140), ('PL401', 'BUSINESS', 380.00, 10),
          ('PL901', 'ECONOMY', 489.00, 260), ('PL901', 'PREMIUM_ECONOMY', 899.00, 24),
          ('PL901', 'BUSINESS', 2450.00, 30),
          ('PL501', 'ECONOMY', 99.00, 80),
          ('PL302', 'ECONOMY', 149.00, 170), ('PL302', 'BUSINESS', 499.00, 18)
     ) AS v (flight_number, cabin_class, price, seats_sold)
         JOIN flight f ON f.flight_number = v.flight_number
    ON CONFLICT ON CONSTRAINT uk_fare_flight_class DO NOTHING;

INSERT INTO maintenance (aircraft_id, start_at, end_at, type, status, description, comment)
SELECT ac.id,
       (CURRENT_DATE + m.start_day + TIME '06:00') AT TIME ZONE 'Europe/Paris',
       (CURRENT_DATE + m.end_day + TIME '22:00') AT TIME ZONE 'Europe/Paris',
       m.type, m.status, m.description, m.comment
FROM (VALUES
          ('F-PLB1', -2, 5, 'REPAIR', 'IN_PROGRESS', 'Remplacement du train d''atterrissage avant', 'Pièce attendue sous 48 h'),
          ('F-PLA2', 3, 3, 'A_CHECK', 'PLANNED', 'Visite A programmée', NULL),
          ('F-PLC1', -40, -30, 'C_CHECK', 'COMPLETED', 'Visite C', 'Aucune anomalie majeure')
     ) AS m (registration, start_day, end_day, type, status, description, comment)
         JOIN aircraft ac ON ac.registration = m.registration
WHERE NOT EXISTS (SELECT 1 FROM maintenance existing
                  WHERE existing.aircraft_id = ac.id AND existing.status = m.status);

INSERT INTO crew_request (pilot_id, flight_id, type, start_date, end_date, message, status)
SELECT p.id, f.id, r.type, CURRENT_DATE + r.start_day, CURRENT_DATE + r.end_day, r.message, r.status
FROM (VALUES
          ('FR-CPL-0004', NULL, 'LEAVE', 10, 17, 'Congés de fin d''année', 'PENDING'),
          ('FR-ATPL-0002', NULL, 'UNAVAILABILITY', 5, 5, 'Formation simulateur', 'APPROVED'),
          ('FR-CPL-0005', 'PL901', 'FLIGHT_WITHDRAWAL', 1, 1, 'Rendez-vous médical ce jour-là', 'PENDING'),
          ('FR-CPL-0007', 'PL501', 'FLIGHT_ASSIGNMENT', 1, 1, 'Disponible pour compléter l''équipage', 'PENDING')
     ) AS r (license_number, flight_number, type, start_day, end_day, message, status)
         JOIN pilot p ON p.license_number = r.license_number
         LEFT JOIN flight f ON f.flight_number = r.flight_number
WHERE NOT EXISTS (SELECT 1 FROM crew_request existing
                  WHERE existing.pilot_id = p.id AND existing.type = r.type);