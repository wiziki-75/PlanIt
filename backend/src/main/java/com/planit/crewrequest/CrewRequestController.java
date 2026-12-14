package com.planit.crewrequest;

import java.util.List;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/crew-requests")
@Tag(name = "Crew requests")
public class CrewRequestController {

    private final CrewRequestService service;

    public CrewRequestController(CrewRequestService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "List crew requests, most recent first")
    public List<CrewRequestDto> findAll(
            @Parameter(description = "Only requests sent by this pilot") @RequestParam(required = false) Long pilotId,
            @Parameter(description = "Only requests about this flight") @RequestParam(required = false) Long flightId,
            @Parameter(description = "Only requests of this type") @RequestParam(required = false)
            CrewRequestType type,
            @Parameter(description = "Only requests with this status") @RequestParam(required = false)
            CrewRequestStatus status) {
        return service.findAll(pilotId, flightId, type, status);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a crew request by id")
    public CrewRequestDto findById(@PathVariable Long id) {
        return service.findById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Send a crew request", description = "The request is created with the PENDING status.")
    public CrewRequestDto create(@Valid @RequestBody CrewRequestInput input) {
        return service.create(input);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a crew request", description = "Only while it is PENDING.")
    public CrewRequestDto update(@PathVariable Long id, @Valid @RequestBody CrewRequestInput input) {
        return service.update(id, input);
    }

    @PostMapping("/{id}/approve")
    @Operation(summary = "Approve a pending crew request",
            description = "An absence is refused (409) while the pilot is assigned to flights during the period.")
    public CrewRequestDto approve(@PathVariable Long id) {
        return service.approve(id);
    }

    @PostMapping("/{id}/reject")
    @Operation(summary = "Reject a pending crew request")
    public CrewRequestDto reject(@PathVariable Long id) {
        return service.reject(id);
    }

    @PostMapping("/{id}/cancel")
    @Operation(summary = "Cancel a pending crew request (by the pilot)")
    public CrewRequestDto cancel(@PathVariable Long id) {
        return service.cancel(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a crew request")
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }
}
