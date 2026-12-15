package com.planit.radar;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

/** Position réelle d'un vol de la compagnie, lue sur le réseau radar. */
@Schema(name = "RadarPosition")
public record RadarPosition(
        Long flightId,
        String flightNumber,
        @Schema(description = "Radio callsign matched on the radar network", example = "AFR1180") String callsign,
        double latitude,
        double longitude,
        @Schema(description = "True track in degrees, 0 = north, null if unknown") Double headingDegrees,
        Double altitudeMeters,
        Double speedMetersPerSecond,
        boolean onGround,
        @Schema(description = "When the position was observed") Instant observedAt,
        @Schema(example = "OpenSky") String source) {
}
