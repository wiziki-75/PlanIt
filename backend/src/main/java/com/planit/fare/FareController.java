package com.planit.fare;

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
@RequestMapping("/api/fares")
@Tag(name = "Fares")
public class FareController {

    private final FareService service;

    public FareController(FareService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "List fares")
    public List<FareDto> findAll(@Parameter(description = "Only the fares of this flight")
                                 @RequestParam(required = false) Long flightId) {
        return service.findAll(flightId);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a fare by id")
    public FareDto findById(@PathVariable Long id) {
        return service.findById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Add a fare to a flight",
            description = "One fare per cabin class and flight. Seats sold must fit in the assigned aircraft.")
    public FareDto create(@Valid @RequestBody FareRequest request) {
        return service.create(request);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a fare")
    public FareDto update(@PathVariable Long id, @Valid @RequestBody FareRequest request) {
        return service.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a fare")
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }
}
