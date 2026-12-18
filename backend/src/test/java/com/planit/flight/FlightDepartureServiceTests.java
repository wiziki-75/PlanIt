package com.planit.flight;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.random.RandomGenerator;

import org.junit.jupiter.api.Test;

class FlightDepartureServiceTests {

    private static final Instant NOW = Instant.parse("2026-12-18T10:00:00Z");

    /** Hasard contrôlé : tirage de probabilité et durée de retard fixés. */
    private static RandomGenerator random(double chance, int delayMinutes) {
        return new RandomGenerator() {
            @Override
            public long nextLong() {
                return 0;
            }

            @Override
            public double nextDouble() {
                return chance;
            }

            @Override
            public int nextInt(int origin, int bound) {
                return delayMinutes;
            }
        };
    }

    private static Flight flight(FlightStatus status, Instant departure) {
        return new Flight("PL100", null, null, departure, departure.plus(Duration.ofHours(2)), status);
    }

    private static void advance(RandomGenerator random, Flight... flights) {
        FlightRepository repository = mock(FlightRepository.class);
        when(repository.findNotDepartedSince(any(), any())).thenReturn(List.of(flights));
        new FlightDepartureService(repository, random, 0.25, 15, 90).advance(NOW);
    }

    @Test
    void aFlightPastItsDepartureTimeDeparts() {
        Flight flight = flight(FlightStatus.SCHEDULED, NOW.minusSeconds(30));
        advance(random(0.9, 40), flight);
        assertThat(flight.getStatus()).isEqualTo(FlightStatus.DEPARTED);
        assertThat(flight.getDelayMinutes()).isZero();
    }

    @Test
    void anUnluckyFlightIsDelayedToANewTimeInTheFuture() {
        Flight flight = flight(FlightStatus.BOARDING, NOW.minus(Duration.ofMinutes(2)));
        advance(random(0.1, 40), flight);
        assertThat(flight.getStatus()).isEqualTo(FlightStatus.DELAYED);
        // 2 min déjà écoulées + 40 min de retard tiré = 42, arrondi à 45
        assertThat(flight.getDelayMinutes()).isEqualTo(45);
        assertThat(flight.getEstimatedDeparture()).isAfter(NOW);
        assertThat(flight.getEstimatedArrival()).isEqualTo(flight.getScheduledArrival().plus(Duration.ofMinutes(45)));
    }

    @Test
    void aFlightThatShouldHaveLeftLongAgoDepartsWithoutADelay() {
        Flight flight = flight(FlightStatus.SCHEDULED, NOW.minus(Duration.ofDays(2)));
        advance(random(0.0, 40), flight);
        assertThat(flight.getStatus()).isEqualTo(FlightStatus.DEPARTED);
        assertThat(flight.getDelayMinutes()).isZero();
    }

    @Test
    void aDelayedFlightDepartsAtItsNewTimeWithoutAnotherDelay() {
        Flight waiting = flight(FlightStatus.DELAYED, NOW.minus(Duration.ofMinutes(10)));
        waiting.changeStatus(FlightStatus.DELAYED, 30);
        Flight due = flight(FlightStatus.DELAYED, NOW.minus(Duration.ofMinutes(40)));
        due.changeStatus(FlightStatus.DELAYED, 30);

        advance(random(0.0, 40), waiting, due);

        assertThat(waiting.getStatus()).isEqualTo(FlightStatus.DELAYED);
        assertThat(due.getStatus()).isEqualTo(FlightStatus.DEPARTED);
        assertThat(due.getDelayMinutes()).isEqualTo(30);
    }
}
