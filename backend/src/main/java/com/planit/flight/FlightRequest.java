package com.planit.flight;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;

/** Création ou modification d'un vol. L'avion et l'équipage peuvent être affectés plus tard. */
@Schema(name = "FlightRequest")
public record FlightRequest(
        @Schema(example = "PL701") @NotBlank @Pattern(regexp = "[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]?",
                message = "must look like PL101") String flightNumber,
        @Schema(example = "1") @NotNull Long departureAirportId,
        @Schema(example = "3") @NotNull Long arrivalAirportId,
        @Schema(example = "2026-12-20T07:00:00Z") @NotNull Instant scheduledDeparture,
        @Schema(example = "2026-12-20T08:30:00Z") @NotNull Instant scheduledArrival,
        @Schema(description = "Optional", example = "1") Long aircraftId,
        @Schema(description = "Optional; must have the CAPTAIN rank", example = "1") Long captainId,
        @Schema(description = "Optional", example = "4") Long firstOfficerId,
        @Schema(description = "Defaults to SCHEDULED", example = "SCHEDULED") FlightStatus status,
        @Schema(description = "Defaults to 0", example = "0") @PositiveOrZero Integer delayMinutes) {
}
