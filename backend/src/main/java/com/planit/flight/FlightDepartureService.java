package com.planit.flight;

import java.time.Duration;
import java.time.Instant;
import java.util.Random;
import java.util.random.RandomGenerator;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Fait avancer les vols dans le temps, une fois leur heure de départ passée :
 * <ul>
 *   <li>un vol prévu (SCHEDULED ou BOARDING) part (DEPARTED), sauf s'il tire un retard au hasard :
 *       il passe alors en DELAYED avec une nouvelle heure de départ, dans le futur. Seul un vol dont l'heure
 *       vient de passer (moins de 15 minutes) peut tirer un retard ;</li>
 *   <li>un vol retardé (DELAYED) part quand sa nouvelle heure est passée.</li>
 * </ul>
 * Appelé régulièrement par {@link FlightDepartureScheduler}.
 */
@Service
public class FlightDepartureService {

    private static final Logger log = LoggerFactory.getLogger(FlightDepartureService.class);
    private static final int DELAY_STEP_MINUTES = 5;
    /**
     * Un retard n'est tiré que pour un vol dont l'heure vient de passer. Un vol parti depuis plus longtemps
     * (par exemple pendant que l'API était arrêtée) passe directement en DEPARTED.
     */
    private static final Duration DELAY_WINDOW = Duration.ofMinutes(15);

    private final FlightRepository repository;
    private final RandomGenerator random;
    private final double delayProbability;
    private final int minDelayMinutes;
    private final int maxDelayMinutes;

    @Autowired
    public FlightDepartureService(
            FlightRepository repository,
            @Value("${planit.flights.auto-departure.delay-probability}") double delayProbability,
            @Value("${planit.flights.auto-departure.min-delay-minutes}") int minDelayMinutes,
            @Value("${planit.flights.auto-departure.max-delay-minutes}") int maxDelayMinutes) {
        this(repository, new Random(), delayProbability, minDelayMinutes, maxDelayMinutes);
    }

    FlightDepartureService(FlightRepository repository, RandomGenerator random, double delayProbability,
                           int minDelayMinutes, int maxDelayMinutes) {
        if (delayProbability < 0 || delayProbability > 1 || minDelayMinutes < 1 || maxDelayMinutes < minDelayMinutes) {
            throw new IllegalArgumentException("Invalid auto-departure settings");
        }
        this.repository = repository;
        this.random = random;
        this.delayProbability = delayProbability;
        this.minDelayMinutes = minDelayMinutes;
        this.maxDelayMinutes = maxDelayMinutes;
    }

    /** Met à jour les vols dont l'heure de départ (prévue ou retardée) est passée à l'instant {@code now}. */
    @Transactional
    public void advance(Instant now) {
        for (Flight flight : repository.findNotDepartedSince(FlightStatus.NOT_DEPARTED, now)) {
            if (flight.getEstimatedDeparture().isAfter(now)) {
                continue; // retard en cours : nouvelle heure pas encore atteinte
            }
            boolean justDue = flight.getEstimatedDeparture().isAfter(now.minus(DELAY_WINDOW));
            if (flight.getStatus() != FlightStatus.DELAYED && justDue && random.nextDouble() < delayProbability) {
                delay(flight, now);
            } else {
                flight.changeStatus(FlightStatus.DEPARTED, flight.getDelayMinutes());
                log.info("Flight {} departed (delay: {} min)", flight.getFlightNumber(), flight.getDelayMinutes());
            }
        }
    }

    /** Nouvelle heure de départ : entre min et max minutes après maintenant, arrondie aux 5 minutes. */
    private void delay(Flight flight, Instant now) {
        Instant newDeparture = now.plus(Duration.ofMinutes(random.nextInt(minDelayMinutes, maxDelayMinutes + 1)));
        long minutes = Duration.between(flight.getScheduledDeparture(), newDeparture).toMinutes();
        int delay = (int) Math.ceilDiv(minutes, DELAY_STEP_MINUTES) * DELAY_STEP_MINUTES;
        flight.changeStatus(FlightStatus.DELAYED, delay);
        log.info("Flight {} delayed by {} min, new departure {}", flight.getFlightNumber(), delay,
                flight.getEstimatedDeparture());
    }
}
