package com.planit.crewrequest;

import java.time.Instant;
import java.time.LocalDate;

import com.planit.flight.Flight;
import com.planit.pilot.Pilot;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "CrewRequest")
public record CrewRequestDto(
        Long id,
        PilotSummary pilot,
        FlightSummary flight,
        CrewRequestType type,
        LocalDate startDate,
        LocalDate endDate,
        String message,
        CrewRequestStatus status,
        Instant createdAt) {

    @Schema(name = "CrewRequestPilotSummary")
    public record PilotSummary(Long id, String fullName) {
        static PilotSummary from(Pilot pilot) {
            return new PilotSummary(pilot.getId(), pilot.getFullName());
        }
    }

    @Schema(name = "CrewRequestFlightSummary")
    public record FlightSummary(Long id, String flightNumber, Instant scheduledDeparture) {
        static FlightSummary from(Flight flight) {
            return flight == null ? null
                    : new FlightSummary(flight.getId(), flight.getFlightNumber(), flight.getScheduledDeparture());
        }
    }

    public static CrewRequestDto from(CrewRequest request) {
        return new CrewRequestDto(request.getId(), PilotSummary.from(request.getPilot()),
                FlightSummary.from(request.getFlight()), request.getType(), request.getStartDate(),
                request.getEndDate(), request.getMessage(), request.getStatus(), request.getCreatedAt());
    }
}
