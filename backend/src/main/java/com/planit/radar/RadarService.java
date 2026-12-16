package com.planit.radar;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import com.planit.flight.FlightDto;
import com.planit.flight.FlightService;
import com.planit.flight.FlightStatus;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Positions réelles des vols en cours, retrouvées par leur numéro de vol. Un vol dont la compagnie est
 * inconnue (les vols fictifs de la démo) ou absent du radar n'a pas de position : la carte le simule.
 */
@Service
public class RadarService {

    private final FlightService flightService;
    private final OpenSkyClient openSky;
    private final boolean enabled;

    public RadarService(FlightService flightService, OpenSkyClient openSky,
                        @Value("${planit.radar.enabled}") boolean enabled) {
        this.flightService = flightService;
        this.openSky = openSky;
        this.enabled = enabled;
    }

    public List<RadarPosition> positions() {
        if (!enabled) {
            return List.of();
        }
        List<FlightDto> departed = flightService.findAll(FlightStatus.DEPARTED, null, null, null, null, null);
        // Pas d'appel au service externe (et donc pas de quota consommé) s'il n'y a aucun vol identifiable.
        if (departed.stream().noneMatch(f -> !Callsigns.candidates(f.flightNumber()).isEmpty())) {
            return List.of();
        }
        return match(departed, openSky.states());
    }

    static List<RadarPosition> match(List<FlightDto> flights, Map<String, AircraftState> states) {
        List<RadarPosition> positions = new ArrayList<>();
        for (FlightDto flight : flights) {
            Callsigns.candidates(flight.flightNumber()).stream()
                    .map(states::get)
                    .filter(state -> state != null)
                    .findFirst()
                    .ifPresent(state -> positions.add(new RadarPosition(flight.id(), flight.flightNumber(),
                            state.callsign(), state.latitude(), state.longitude(), state.headingDegrees(),
                            state.altitudeMeters(), state.speedMetersPerSecond(), state.onGround(),
                            state.observedAt(), "OpenSky")));
        }
        return positions;
    }
}
