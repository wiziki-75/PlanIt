package com.planit.aircraft;

import java.math.BigDecimal;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

@Schema(name = "AircraftRequest")
public record AircraftRequest(
        @Schema(example = "F-PLA4") @NotBlank @Size(max = 10) String registration,
        @Schema(example = "1") @NotNull Long aircraftTypeId,
        @Schema(example = "2024-03-15") @NotNull @PastOrPresent LocalDate inServiceDate,
        @Schema(example = "1250.5") @NotNull @PositiveOrZero @Digits(integer = 9, fraction = 1) BigDecimal flightHours,
        @Schema(example = "true") @NotNull Boolean active) {
}
