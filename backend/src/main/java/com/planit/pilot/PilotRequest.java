package com.planit.pilot;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Set;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

/** Création ou modification d'un profil pilote. userId est ignoré en modification. */
@Schema(name = "PilotRequest")
public record PilotRequest(
        @Schema(description = "User holding the PILOT role; ignored on update", example = "3") @NotNull Long userId,
        @Schema(example = "FR-ATPL-0008") @NotBlank @Size(max = 20) String licenseNumber,
        @Schema(example = "1988-05-12") @NotNull @Past LocalDate birthDate,
        @Schema(example = "CAPTAIN") @NotNull PilotRank rank,
        @Schema(example = "2027-06-30") @NotNull LocalDate medicalExpiryDate,
        @Schema(example = "8540.5") @NotNull @PositiveOrZero @Digits(integer = 7, fraction = 1) BigDecimal flightHours,
        @Schema(description = "Ids of the aircraft types the pilot is qualified on", example = "[1, 2]")
        Set<Long> qualificationIds) {
}
