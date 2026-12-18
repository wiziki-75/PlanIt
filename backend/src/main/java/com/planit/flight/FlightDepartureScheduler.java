package com.planit.flight;

import java.time.Clock;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/**
 * Vérifie régulièrement les heures de départ (toutes les minutes par défaut).
 * Désactivable avec planit.flights.auto-departure.enabled=false (c'est le cas dans les tests).
 */
@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "planit.flights.auto-departure.enabled", havingValue = "true", matchIfMissing = true)
public class FlightDepartureScheduler {

    private final FlightDepartureService departures;
    private final Clock clock = Clock.systemUTC();

    public FlightDepartureScheduler(FlightDepartureService departures) {
        this.departures = departures;
    }

    @Scheduled(fixedDelayString = "${planit.flights.auto-departure.interval}",
            initialDelayString = "${planit.flights.auto-departure.interval}")
    void advanceFlights() {
        departures.advance(clock.instant());
    }
}
