package com.planit.radar;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import com.planit.flight.FlightDto;
import com.planit.flight.FlightStatus;
import org.junit.jupiter.api.Test;

class RadarServiceTests {

    private static FlightDto flight(long id, String number) {
        return new FlightDto(id, number, null, null, Instant.now(), Instant.now(), 0, Instant.now(), Instant.now(),
                null, null, null, FlightStatus.DEPARTED);
    }

    private static AircraftState state(String callsign, double lat, double lon) {
        return new AircraftState(callsign, lat, lon, 10000.0, 230.0, 270.0, false, Instant.parse("2026-12-15T12:00:00Z"));
    }

    @Test
    void matchesFlightsToTheRadarByFlightNumber() {
        List<RadarPosition> positions = RadarService.match(
                List.of(flight(1, "AF1180"), flight(2, "PL101"), flight(3, "BA304")),
                Map.of("AFR1180", state("AFR1180", 48.0, 2.0), "DLH717", state("DLH717", 53.0, 9.0)));

        // PL101 (fictif) et BA304 (absent du radar) n'ont pas de position réelle.
        assertThat(positions).hasSize(1);
        RadarPosition position = positions.getFirst();
        assertThat(position.flightId()).isEqualTo(1L);
        assertThat(position.callsign()).isEqualTo("AFR1180");
        assertThat(position.latitude()).isEqualTo(48.0);
        assertThat(position.headingDegrees()).isEqualTo(270.0);
        assertThat(position.source()).isEqualTo("OpenSky");
    }

    @Test
    void findsAFlightWrittenWithLeadingZeros() {
        List<RadarPosition> positions = RadarService.match(List.of(flight(1, "AF006")),
                Map.of("AFR6", state("AFR6", 50.0, -30.0)));
        assertThat(positions).extracting(RadarPosition::callsign).containsExactly("AFR6");
    }
}
