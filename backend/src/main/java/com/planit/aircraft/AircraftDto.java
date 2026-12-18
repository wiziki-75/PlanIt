package com.planit.aircraft;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.planit.aircrafttype.AircraftTypeDto;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "Aircraft")
public record AircraftDto(
        Long id,
        String registration,
        AircraftTypeDto.Summary aircraftType,
        @Schema(description = "Shortcut for aircraftType.manufacturer") String manufacturer,
        @Schema(description = "Shortcut for aircraftType.name") String model,
        @Schema(description = "Shortcut for aircraftType.seatCount") int seatCapacity,
        LocalDate inServiceDate,
        BigDecimal flightHours,
        boolean active,
        @Schema(description = "Computed: OUT_OF_SERVICE if not active, IN_MAINTENANCE during a maintenance")
        AircraftStatus status) {

    public static AircraftDto from(Aircraft aircraft, boolean inMaintenance) {
        var type = aircraft.getAircraftType();
        AircraftStatus status = !aircraft.isActive() ? AircraftStatus.OUT_OF_SERVICE
                : inMaintenance ? AircraftStatus.IN_MAINTENANCE
                : AircraftStatus.AVAILABLE;
        return new AircraftDto(aircraft.getId(), aircraft.getRegistration(), AircraftTypeDto.Summary.from(type),
                type.getManufacturer(), type.getName(), type.getSeatCount(), aircraft.getInServiceDate(),
                aircraft.getFlightHours(), aircraft.isActive(), status);
    }
}
