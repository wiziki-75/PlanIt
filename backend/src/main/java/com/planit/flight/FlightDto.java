package com.planit.flight;

import java.time.Instant;

import com.planit.aircraft.Aircraft;
import com.planit.airport.Airport;
import com.planit.pilot.Pilot;

/**
 * Vol tel qu'exposé par l'API, avec un résumé des entités liées pour l'affichage.
 */
public record FlightDto(
        Long id,
        String flightNumber,
        AirportSummary departureAirport,
        AirportSummary arrivalAirport,
        Instant scheduledDeparture,
        Instant scheduledArrival,
        AircraftSummary aircraft,
        PilotSummary captain,
        PilotSummary firstOfficer,
        FlightStatus status) {

    public record AirportSummary(Long id, String iataCode, String city) {
        static AirportSummary from(Airport airport) {
            return new AirportSummary(airport.getId(), airport.getIataCode(), airport.getCity());
        }
    }

    public record AircraftSummary(Long id, String registration, String model) {
        static AircraftSummary from(Aircraft aircraft) {
            return aircraft == null ? null
                    : new AircraftSummary(aircraft.getId(), aircraft.getRegistration(), aircraft.getModel());
        }
    }

    public record PilotSummary(Long id, String fullName) {
        static PilotSummary from(Pilot pilot) {
            return pilot == null ? null
                    : new PilotSummary(pilot.getId(), pilot.getFirstName() + " " + pilot.getLastName());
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
                AircraftSummary.from(flight.getAircraft()),
                PilotSummary.from(flight.getCaptain()),
                PilotSummary.from(flight.getFirstOfficer()),
                flight.getStatus());
    }
}
