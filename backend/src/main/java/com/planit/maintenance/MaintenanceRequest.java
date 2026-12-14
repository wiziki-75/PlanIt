package com.planit.maintenance;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Schema(name = "MaintenanceRequest")
public record MaintenanceRequest(
        @Schema(example = "1") @NotNull Long aircraftId,
        @Schema(example = "2026-12-20T06:00:00Z") @NotNull Instant startAt,
        @Schema(example = "2026-12-21T18:00:00Z") @NotNull Instant endAt,
        @Schema(example = "A_CHECK") @NotNull MaintenanceType type,
        @Schema(description = "Defaults to PLANNED", example = "PLANNED") MaintenanceStatus status,
        @Schema(example = "Visite A programmée") @NotBlank @Size(max = 500) String description,
        @Size(max = 1000) String comment) {
}
