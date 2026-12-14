package com.planit.aircrafttype;

import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "AircraftType")
public record AircraftTypeDto(
        Long id,
        String name,
        String manufacturer,
        int seatCount,
        @Schema(description = "Fuel consumption in litres per flight hour") BigDecimal hourlyFuelConsumption,
        Integer rangeKm) {

    public static AircraftTypeDto from(AircraftType type) {
        return new AircraftTypeDto(type.getId(), type.getName(), type.getManufacturer(), type.getSeatCount(),
                type.getHourlyFuelConsumption(), type.getRangeKm());
    }

    /** Résumé d'un type d'avion, intégré dans les autres ressources. */
    @Schema(name = "AircraftTypeSummary")
    public record Summary(Long id, String name, String manufacturer, int seatCount) {
        public static Summary from(AircraftType type) {
            return new Summary(type.getId(), type.getName(), type.getManufacturer(), type.getSeatCount());
        }
    }
}
