package com.planit.airport;

import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "Airport")
public record AirportDto(Long id, String iataCode, String name, String city, String country,
                         @Schema(example = "Europe/Paris") String timezone,
                         BigDecimal latitude, BigDecimal longitude) {

    public static AirportDto from(Airport airport) {
        return new AirportDto(airport.getId(), airport.getIataCode(), airport.getName(),
                airport.getCity(), airport.getCountry(), airport.getTimezone(),
                airport.getLatitude(), airport.getLongitude());
    }
}
