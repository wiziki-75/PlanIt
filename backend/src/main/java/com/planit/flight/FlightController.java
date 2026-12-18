package com.planit.flight;

import java.time.Instant;
import java.util.List;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/flights")
@Tag(name = "Flights")
public class FlightController {

    private static final String RULES = """
            Rules checked unless the flight is CANCELLED: different airports, arrival after departure, \
            captain with the CAPTAIN rank, active aircraft free of other flights and maintenances, \
            pilots qualified on the aircraft type, with a valid medical certificate, \
            no approved absence and no other flight at the same time.""";

    private final FlightService service;

    public FlightController(FlightService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "List flights ordered by scheduled departure",
            description = "A pilot only gets the flights they fly (as captain or first officer), whatever the pilotId filter.")
    public List<FlightDto> findAll(
            @Parameter(description = "Only flights with this status") @RequestParam(required = false)
            FlightStatus status,
            @Parameter(description = "Only flights departing at or after this instant (ISO-8601)")
            @RequestParam(required = false) Instant from,
            @Parameter(description = "Only flights departing before this instant (ISO-8601)")
            @RequestParam(required = false) Instant to,
            @Parameter(description = "Only flights departing from or arriving at this airport")
            @RequestParam(required = false) Long airportId,
            @Parameter(description = "Only flights operated by this aircraft")
            @RequestParam(required = false) Long aircraftId,
            @Parameter(description = "Only flights where this pilot is captain or first officer")
            @RequestParam(required = false) Long pilotId) {
        return service.findAll(status, from, to, airportId, aircraftId, pilotId);
    }

    @GetMapping("/open")
    @Operation(summary = "Upcoming flights whose crew is incomplete, for flight assignment requests",
            description = "A short summary only. A pilot gets the flights where they could take a free seat: "
                    + "not already on the crew, and the CAPTAIN rank when only the captain seat is free.")
    public List<OpenFlightDto> findOpen() {
        return service.findOpen();
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a flight by id", description = "404 for a pilot asking for a flight they do not fly.")
    public FlightDto findById(@PathVariable Long id) {
        return service.findById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Schedule a flight", description = RULES)
    public FlightDto create(@Valid @RequestBody FlightRequest request) {
        return service.create(request);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a flight (schedule, aircraft, crew, status)", description = RULES)
    public FlightDto update(@PathVariable Long id, @Valid @RequestBody FlightRequest request) {
        return service.update(id, request);
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Update the operational status and delay of a flight")
    public FlightDto changeStatus(@PathVariable Long id, @Valid @RequestBody FlightStatusUpdate update) {
        return service.changeStatus(id, update);
    }

    @PatchMapping("/{id}/aircraft")
    @Operation(summary = "Move a flight to another aircraft, or leave it without aircraft",
            description = "Same rules as a full update. Refused (422) once the flight has departed or is cancelled.")
    public FlightDto changeAircraft(@PathVariable Long id, @Valid @RequestBody FlightAircraftUpdate update) {
        return service.changeAircraft(id, update);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a flight", description = "Its fares are deleted; its crew requests are kept.")
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }
}
