package com.planit.aircraft;

public record AircraftDto(Long id, String registration, String manufacturer, String model,
                          int seatCapacity, AircraftStatus status) {

    public static AircraftDto from(Aircraft aircraft) {
        return new AircraftDto(aircraft.getId(), aircraft.getRegistration(), aircraft.getManufacturer(),
                aircraft.getModel(), aircraft.getSeatCapacity(), aircraft.getStatus());
    }
}
