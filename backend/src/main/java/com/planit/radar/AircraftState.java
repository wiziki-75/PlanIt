package com.planit.radar;

import java.time.Instant;

/** Dernière position connue d'un avion, telle que la publie le réseau radar (OpenSky). */
public record AircraftState(String callsign, double latitude, double longitude, Double altitudeMeters,
                            Double speedMetersPerSecond, Double headingDegrees, boolean onGround,
                            Instant observedAt) {
}
