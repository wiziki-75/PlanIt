package com.planit.flight;

import java.time.Instant;

import com.planit.aircraft.Aircraft;
import com.planit.airport.Airport;
import com.planit.pilot.Pilot;
import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Vol tel qu'exposé par l'API, avec un résumé des entités liées pour l'affichage.
 */
@Schema(name = "Flight")
public record FlightDto(
        Long id,
        String flightNumber,
        AirportSummary departureAirport,
        AirportSummary arrivalAirport,
        Instant scheduledDeparture,
        Instant scheduledArrival,
        @Schema(description = "Delay in minutes, 0 when on time") int delayMinutes,
        @Schema(description = "scheduledDeparture + delayMinutes") Instant estimatedDeparture,
        @Schema(description = "scheduledArrival + delayMinutes") Instant estimatedArrival,
        AircraftSummary aircraft,
        PilotSummary captain,
        PilotSummary firstOfficer,
        FlightStatus status) {

    @Schema(name = "FlightAirportSummary")
    public record AirportSummary(Long id, String iataCode, String city, String timezone) {
        static AirportSummary from(Airport airport) {
            return new AirportSummary(airport.getId(), airport.getIataCode(), airport.getCity(),
                    airport.getTimezone());
        }
    }

    @Schema(name = "FlightAircraftSummary")
    public record AircraftSummary(Long id, String registration, String model) {
        static AircraftSummary from(Aircraft aircraft) {
            return aircraft == null ? null
                    : new AircraftSummary(aircraft.getId(), aircraft.getRegistration(),
                    aircraft.getAircraftType().getName());
        }
    }

    @Schema(name = "FlightPilotSummary")
    public record PilotSummary(Long id, String fullName) {
        static PilotSummary from(Pilot pilot) {
            return pilot == null ? null : new PilotSummary(pilot.getId(), pilot.getFullName());
        }
    }

    public static FlightDto from(Flight flight) {
        return new FlightDto(
                flight.getId(),
                flight.getFlightNumber(),
                AirportSummary.from(flight.getDepartureAirport()),
                AirportSummary.from(flight.getArrivalAirport()),
                flight.getScheduledDeparture(),
                flight.getScheduledArrival(),
                flight.getDelayMinutes(),
                flight.getEstimatedDeparture(),
                flight.getEstimatedArrival(),
                AircraftSummary.from(flight.getAircraft()),
                PilotSummary.from(flight.getCaptain()),
                PilotSummary.from(flight.getFirstOfficer()),
                flight.getStatus());
    }
}
