package com.planit.maintenance;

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
@RequestMapping("/api/maintenances")
@Tag(name = "Maintenances")
public class MaintenanceController {

    private final MaintenanceService service;

    public MaintenanceController(MaintenanceService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "List maintenances ordered by start date")
    public List<MaintenanceDto> findAll(
            @Parameter(description = "Only maintenances of this aircraft") @RequestParam(required = false) Long aircraftId,
            @Parameter(description = "Only maintenances with this status") @RequestParam(required = false)
            MaintenanceStatus status,
            @Parameter(description = "Only maintenances ending after this instant (ISO-8601)")
            @RequestParam(required = false) Instant from,
            @Parameter(description = "Only maintenances starting before this instant (ISO-8601)")
            @RequestParam(required = false) Instant to) {
        return service.findAll(aircraftId, status, from, to);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a maintenance by id")
    public MaintenanceDto findById(@PathVariable Long id) {
        return service.findById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Schedule a maintenance",
            description = "Refused (409) if the aircraft already has a maintenance or a flight during the period.")
    public MaintenanceDto create(@Valid @RequestBody MaintenanceRequest request) {
        return service.create(request);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a maintenance")
    public MaintenanceDto update(@PathVariable Long id, @Valid @RequestBody MaintenanceRequest request) {
        return service.update(id, request);
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Change the status of a maintenance", description = "For example start it or complete it.")
    public MaintenanceDto changeStatus(@PathVariable Long id, @Valid @RequestBody MaintenanceStatusUpdate update) {
        return service.changeStatus(id, update);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a maintenance")
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }
}
