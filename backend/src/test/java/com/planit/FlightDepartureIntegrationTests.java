package com.planit;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

import com.planit.airport.AirportRepository;
import com.planit.flight.Flight;
import com.planit.flight.FlightDepartureService;
import com.planit.flight.FlightRepository;
import com.planit.flight.FlightStatus;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.transaction.annotation.Transactional;

/** Statut automatique au départ, sur la vraie base. Avec une probabilité de retard à 0 : toujours DEPARTED. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = "planit.flights.auto-departure.delay-probability=0")
@Transactional
class FlightDepartureIntegrationTests {

    @Autowired
    private FlightDepartureService departures;

    @Autowired
    private FlightRepository flights;

    @Autowired
    private AirportRepository airports;

    private Flight save(String number, Instant departure, FlightStatus status) {
        var all = airports.findAll();
        return flights.save(new Flight(number, all.get(0), all.get(1), departure,
                departure.plus(Duration.ofHours(2)), status));
    }

    @Test
    void onlyFlightsPastTheirDepartureTimeDepart() {
        Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        Flight past = save("TST1", now.minus(Duration.ofMinutes(5)), FlightStatus.SCHEDULED);
        Flight future = save("TST2", now.plus(Duration.ofHours(1)), FlightStatus.SCHEDULED);
        Flight cancelled = save("TST3", now.minus(Duration.ofMinutes(5)), FlightStatus.CANCELLED);

        departures.advance(now);
        flights.flush();

        assertThat(past.getStatus()).isEqualTo(FlightStatus.DEPARTED);
        assertThat(future.getStatus()).isEqualTo(FlightStatus.SCHEDULED);
        assertThat(cancelled.getStatus()).isEqualTo(FlightStatus.CANCELLED);
    }
}
