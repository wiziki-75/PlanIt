package com.planit.airport;

import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

@Schema(name = "AirportRequest")
public record AirportRequest(
        @Schema(example = "CDG") @NotBlank @Pattern(regexp = "[A-Z]{3}", message = "must be 3 uppercase letters")
        String iataCode,
        @Schema(example = "Aéroport Paris-Charles de Gaulle") @NotBlank @Size(max = 150) String name,
        @Schema(example = "Paris") @NotBlank @Size(max = 100) String city,
        @Schema(example = "France") @NotBlank @Size(max = 100) String country,
        @Schema(description = "IANA time zone id", example = "Europe/Paris") @NotBlank @Size(max = 50)
        String timezone,
        @Schema(example = "49.009722") @DecimalMin("-90") @DecimalMax("90") @Digits(integer = 3, fraction = 6)
        BigDecimal latitude,
        @Schema(example = "2.547778") @DecimalMin("-180") @DecimalMax("180") @Digits(integer = 3, fraction = 6)
        BigDecimal longitude) {
}
