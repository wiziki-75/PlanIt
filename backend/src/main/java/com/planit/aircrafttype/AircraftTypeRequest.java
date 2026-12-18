package com.planit.aircrafttype;

import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

@Schema(name = "AircraftTypeRequest")
public record AircraftTypeRequest(
        @Schema(example = "A320neo") @NotBlank @Size(max = 50) String name,
        @Schema(example = "Airbus") @NotBlank @Size(max = 50) String manufacturer,
        @Schema(example = "186") @NotNull @Positive Integer seatCount,
        @Schema(description = "Fuel consumption in litres per flight hour", example = "2500")
        @NotNull @Positive @Digits(integer = 6, fraction = 2) BigDecimal hourlyFuelConsumption,
        @Schema(example = "6300") @NotNull @Positive Integer rangeKm) {
}
