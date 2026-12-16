package com.planit.flight;

import io.swagger.v3.oas.annotations.media.Schema;

/** Changement d'avion d'un vol, par exemple depuis le planning (PLANIT-7). */
@Schema(name = "FlightAircraftUpdate")
public record FlightAircraftUpdate(
        @Schema(description = "Null to leave the flight without aircraft", example = "1") Long aircraftId) {
}
