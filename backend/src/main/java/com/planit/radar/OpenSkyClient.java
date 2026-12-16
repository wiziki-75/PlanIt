package com.planit.radar;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Lecture des positions d'avions sur OpenSky Network (gratuit, sans clé, quota quotidien limité).
 * La réponse est gardée {@code cache-seconds} secondes : plusieurs écrans ouverts ne coûtent qu'un appel.
 * En cas d'échec (quota atteint, service injoignable), on garde les dernières données et on attend
 * la fin du délai avant de réessayer : la carte retombe alors sur les positions simulées.
 */
@Component
public class OpenSkyClient {

    private static final Logger log = LoggerFactory.getLogger(OpenSkyClient.class);

    private final RestClient http;
    private final Duration cacheDuration;
    private final Clock clock;

    private Map<String, AircraftState> cached = Map.of();
    private Instant nextAttempt = Instant.MIN;

    @Autowired
    public OpenSkyClient(@Value("${planit.radar.opensky-url}") String url,
                         @Value("${planit.radar.cache-seconds}") long cacheSeconds) {
        this(RestClient.builder(), url, cacheSeconds, Clock.systemUTC());
    }

    OpenSkyClient(RestClient.Builder builder, String url, long cacheSeconds, Clock clock) {
        this.http = builder.baseUrl(url).defaultHeader("User-Agent", "planit-radar").build();
        this.cacheDuration = Duration.ofSeconds(cacheSeconds);
        this.clock = clock;
    }

    /** Avions connus du radar, par indicatif (« AFR1180 »). */
    public synchronized Map<String, AircraftState> states() {
        Instant now = clock.instant();
        if (now.isBefore(nextAttempt)) {
            return cached;
        }
        nextAttempt = now.plus(cacheDuration);
        try {
            Map<?, ?> body = http.get().uri("/states/all").retrieve().body(Map.class);
            cached = parse(body);
        } catch (RestClientException e) {
            log.warn("OpenSky unavailable, keeping the previous positions: {}", e.getMessage());
        }
        return cached;
    }

    private static Map<String, AircraftState> parse(Map<?, ?> body) {
        Map<String, AircraftState> states = new HashMap<>();
        if (body == null || !(body.get("states") instanceof List<?> rows)) {
            return states;
        }
        for (Object row : rows) {
            if (!(row instanceof List<?> s) || s.size() < 11 || !(s.get(1) instanceof String callsign)
                    || callsign.isBlank() || !(s.get(5) instanceof Number lon) || !(s.get(6) instanceof Number lat)) {
                continue;
            }
            Number time = s.get(3) instanceof Number t ? t : (s.get(4) instanceof Number c ? c : null);
            if (time == null) {
                continue;
            }
            states.put(callsign.trim(), new AircraftState(callsign.trim(), lat.doubleValue(), lon.doubleValue(),
                    number(s.get(7)), number(s.get(9)), number(s.get(10)), Boolean.TRUE.equals(s.get(8)),
                    Instant.ofEpochSecond(time.longValue())));
        }
        return states;
    }

    private static Double number(Object value) {
        return value instanceof Number n ? n.doubleValue() : null;
    }
}
