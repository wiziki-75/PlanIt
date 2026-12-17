package com.planit.flight;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import com.planit.pilot.PilotRank;
import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Vol dont l'équipage est incomplet, résumé pour une demande d'affectation :
 * pas d'avion ni de noms de l'équipage, seulement le trajet, les horaires et les places libres.
 */
@Schema(name = "OpenFlight")
public record OpenFlightDto(
        Long id,
        String flightNumber,
        FlightDto.AirportSummary departureAirport,
        FlightDto.AirportSummary arrivalAirport,
        Instant scheduledDeparture,
        Instant scheduledArrival,
        @Schema(description = "Crew seats still free", example = "[\"FIRST_OFFICER\"]") List<PilotRank> openSeats) {

    static OpenFlightDto from(Flight flight) {
        List<PilotRank> openSeats = new ArrayList<>();
        if (flight.getCaptain() == null) {
            openSeats.add(PilotRank.CAPTAIN);
        }
        if (flight.getFirstOfficer() == null) {
            openSeats.add(PilotRank.FIRST_OFFICER);
        }
        return new OpenFlightDto(flight.getId(), flight.getFlightNumber(),
                FlightDto.AirportSummary.from(flight.getDepartureAirport()),
                FlightDto.AirportSummary.from(flight.getArrivalAirport()),
                flight.getScheduledDeparture(), flight.getScheduledArrival(), List.copyOf(openSeats));
    }
}
