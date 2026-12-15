package com.planit.pilot;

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
@RequestMapping("/api/pilots")
@Tag(name = "Pilots")
public class PilotController {

    private final PilotService service;

    public PilotController(PilotService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "List pilots ordered by name")
    public List<PilotDto> findAll(
            @Parameter(description = "Only pilots with this rank") @RequestParam(required = false) PilotRank rank,
            @Parameter(description = "Only pilots qualified on this aircraft type")
            @RequestParam(required = false) Long aircraftTypeId,
            @Parameter(description = "Only active (true) or deactivated (false) pilots")
            @RequestParam(required = false) Boolean active) {
        return service.findAll(rank, aircraftTypeId, active);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a pilot by id")
    public PilotDto findById(@PathVariable Long id) {
        return service.findById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create the pilot profile of a user",
            description = "Give userId (a PILOT user without profile) or firstName, lastName and email to create "
                    + "the user too (409 if the email is already used). The Keycloak account is created separately.")
    public PilotDto create(@Valid @RequestBody PilotRequest request) {
        return service.create(request);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a pilot", description = "Replaces the qualifications with qualificationIds.")
    public PilotDto update(@PathVariable Long id, @Valid @RequestBody PilotRequest request) {
        return service.update(id, request);
    }

    @PostMapping("/{id}/deactivate")
    @Operation(summary = "Deactivate a pilot",
            description = "The pilot is kept with the flight history but can no longer be assigned to flights.")
    public PilotDto deactivate(@PathVariable Long id) {
        return service.deactivate(id);
    }

    @PostMapping("/{id}/reactivate")
    @Operation(summary = "Reactivate a deactivated pilot")
    public PilotDto reactivate(@PathVariable Long id) {
        return service.reactivate(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a pilot profile",
            description = "Refused (409) while the pilot is assigned to flights. The user account is kept.")
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }
}
