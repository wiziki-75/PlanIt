package com.planit.crewrequest;

import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Création ou modification d'une demande.
 * Absences (LEAVE, SICK_LEAVE, UNAVAILABILITY) : startDate et endDate obligatoires.
 * Demandes liées à un vol (FLIGHT_ASSIGNMENT, FLIGHT_WITHDRAWAL) : flightId obligatoire ; dates déduites du vol si absentes.
 */
@Schema(name = "CrewRequestInput")
public record CrewRequestInput(
        @Schema(description = "Requesting pilot; ignored on update", example = "1") @NotNull Long pilotId,
        @Schema(description = "Required for FLIGHT_ASSIGNMENT and FLIGHT_WITHDRAWAL") Long flightId,
        @Schema(example = "LEAVE") @NotNull CrewRequestType type,
        @Schema(example = "2027-01-10") LocalDate startDate,
        @Schema(example = "2027-01-17") LocalDate endDate,
        @Schema(example = "Congés d'hiver") @Size(max = 1000) String message) {
}
