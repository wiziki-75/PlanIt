package com.planit.maintenance;

import java.time.Instant;

import com.planit.aircraft.Aircraft;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "Maintenance")
public record MaintenanceDto(
        Long id,
        AircraftSummary aircraft,
        Instant startAt,
        Instant endAt,
        MaintenanceType type,
        MaintenanceStatus status,
        String description,
        String comment) {

    @Schema(name = "MaintenanceAircraftSummary")
    public record AircraftSummary(Long id, String registration, String model) {
        static AircraftSummary from(Aircraft aircraft) {
            return new AircraftSummary(aircraft.getId(), aircraft.getRegistration(),
                    aircraft.getAircraftType().getName());
        }
    }

    public static MaintenanceDto from(Maintenance maintenance) {
        return new MaintenanceDto(maintenance.getId(), AircraftSummary.from(maintenance.getAircraft()),
                maintenance.getStartAt(), maintenance.getEndAt(), maintenance.getType(), maintenance.getStatus(),
                maintenance.getDescription(), maintenance.getComment());
    }
}
