package com.planit.aircrafttype;

import java.util.List;

import io.swagger.v3.oas.annotations.Operation;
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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/aircraft-types")
@Tag(name = "Aircraft types")
public class AircraftTypeController {

    private final AircraftTypeService service;

    public AircraftTypeController(AircraftTypeService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "List aircraft types")
    public List<AircraftTypeDto> findAll() {
        return service.findAll();
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get an aircraft type by id")
    public AircraftTypeDto findById(@PathVariable Long id) {
        return service.findById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create an aircraft type")
    public AircraftTypeDto create(@Valid @RequestBody AircraftTypeRequest request) {
        return service.create(request);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update an aircraft type")
    public AircraftTypeDto update(@PathVariable Long id, @Valid @RequestBody AircraftTypeRequest request) {
        return service.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete an aircraft type",
            description = "Refused (409) while aircraft of this type exist. Pilot qualifications on it are removed.")
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }
}
