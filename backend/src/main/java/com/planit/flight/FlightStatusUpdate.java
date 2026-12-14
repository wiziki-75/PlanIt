package com.planit.flight;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

/** Suivi opérationnel d'un vol : statut et retard. */
@Schema(name = "FlightStatusUpdate")
public record FlightStatusUpdate(
        @Schema(example = "DELAYED") @NotNull FlightStatus status,
        @Schema(description = "Keeps the current delay when omitted", example = "25") @PositiveOrZero
        Integer delayMinutes) {
}
