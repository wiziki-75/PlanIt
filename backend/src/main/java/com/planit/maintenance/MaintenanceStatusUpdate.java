package com.planit.maintenance;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Schema(name = "MaintenanceStatusUpdate")
public record MaintenanceStatusUpdate(
        @Schema(example = "COMPLETED") @NotNull MaintenanceStatus status,
        @Schema(description = "Replaces the current comment when provided", example = "RAS, avion remis en ligne")
        @Size(max = 1000) String comment) {
}
