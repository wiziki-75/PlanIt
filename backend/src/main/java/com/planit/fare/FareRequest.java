package com.planit.fare;

import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

/** Création ou modification d'un tarif. flightId est ignoré en modification. */
@Schema(name = "FareRequest")
public record FareRequest(
        @Schema(description = "Ignored on update", example = "1") @NotNull Long flightId,
        @Schema(example = "ECONOMY") @NotNull CabinClass cabinClass,
        @Schema(example = "129.90") @NotNull @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal price,
        @Schema(example = "120") @NotNull @PositiveOrZero Integer seatsSold) {
}
