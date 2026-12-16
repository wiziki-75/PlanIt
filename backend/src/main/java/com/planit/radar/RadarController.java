package com.planit.radar;

import java.util.List;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/radar")
@Tag(name = "Radar")
public class RadarController {

    private final RadarService service;

    public RadarController(RadarService service) {
        this.service = service;
    }

    @GetMapping("/positions")
    @Operation(summary = "Real positions of the flights in progress",
            description = "Looks the DEPARTED flights up on OpenSky by flight number (AF1180 becomes callsign AFR1180). "
                    + "Only flights found on the radar are returned; the others are simulated by the front end. "
                    + "Answers are cached on the server, and an unavailable radar gives an empty list, never an error.")
    public List<RadarPosition> positions() {
        return service.positions();
    }
}
