package com.planit;

import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

/**
 * Déplacement d'un vol vers un autre avion depuis le planning (PLANIT-7) : PATCH /api/flights/{id}/aircraft
 * applique les règles d'affectation de PLANIT-6. Chaque test est annulé à la fin (rollback).
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@Transactional
class FlightAircraftIntegrationTests {

    /** Jour libre de tout vol, maintenance ou absence de démo (comme dans FlightRulesIntegrationTests). */
    private static final LocalDate DAY = LocalDate.now(ZoneOffset.UTC).plusDays(60);

    @Autowired
    private WebApplicationContext context;

    private MockMvc mockMvc;

    @BeforeEach
    void authenticateAsPlanner() {
        mockMvc = TestJwt.mockMvc(context, TestJwt.planner());
    }

    @Test
    void movesAFlightWithoutTouchingItsStatusDelayOrCrew() throws Exception {
        long flightId = createFlight("PL821", "F-PLA1", "FR-ATPL-0001");
        send(patch("/api/flights/" + flightId + "/status"), """
                {"status": "DELAYED", "delayMinutes": 25}""").andExpect(status().isOk());

        move(flightId, "F-PLA2")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.aircraft.registration", is("F-PLA2")))
                .andExpect(jsonPath("$.status", is("DELAYED")))
                .andExpect(jsonPath("$.delayMinutes", is(25)))
                .andExpect(jsonPath("$.captain.fullName", is("Claire Martin")));
    }

    @Test
    void removesTheAircraftOfAFlight() throws Exception {
        long flightId = createFlight("PL822", "F-PLA1", null);

        move(flightId, null).andExpect(status().isOk()).andExpect(jsonPath("$.aircraft", nullValue()));
    }

    @Test
    void refusesABusyAircraftAndKeepsTheCurrentOne() throws Exception {
        long flightId = createFlight("PL823", "F-PLA1", null);
        createFlight("PL824", "F-PLA2", null);

        move(flightId, "F-PLA2")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail",
                        is("Aircraft F-PLA2 is already assigned to another flight at this time")));
        mockMvc.perform(get("/api/flights/" + flightId))
                .andExpect(jsonPath("$.aircraft.registration", is("F-PLA1")));
    }

    @Test
    void refusesAnAircraftInMaintenance() throws Exception {
        long flightId = createFlight("PL825", "F-PLA1", null);
        send(post("/api/maintenances"), """
                {"aircraftId": %d, "startAt": "%sT06:00:00Z", "endAt": "%sT12:00:00Z", "type": "A_CHECK",
                 "description": "Visite A"}""".formatted(aircraftId("F-PLA2"), DAY, DAY))
                .andExpect(status().isCreated());

        move(flightId, "F-PLA2")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail", is("Aircraft F-PLA2 is in maintenance during this flight")));
    }

    @Test
    void refusesAnAircraftOutOfServiceOrNotKnownByTheCrew() throws Exception {
        long flightId = createFlight("PL826", "F-PLA1", "FR-ATPL-0001");

        move(flightId, "F-PLD1")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail", is("Aircraft F-PLD1 is out of service")));
        move(flightId, "F-PLC1")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail", is("Pilot Claire Martin is not qualified on A350-900")));
    }

    @Test
    void refusesAnAircraftWithFewerSeatsThanAlreadySold() throws Exception {
        long flightId = createFlight("PL827", "F-PLA3", null);
        send(post("/api/fares"), """
                {"flightId": %d, "cabinClass": "ECONOMY", "price": 99, "seatsSold": 200}""".formatted(flightId))
                .andExpect(status().isCreated());

        move(flightId, "F-PLA1")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail", is("Aircraft F-PLA1 has 186 seats but 200 are already sold")));
    }

    @Test
    void refusesToMoveAFlightThatHasDepartedOrIsCancelled() throws Exception {
        long flightId = createFlight("PL828", "F-PLA1", null);
        for (String status : List.of("DEPARTED", "ARRIVED", "CANCELLED")) {
            send(patch("/api/flights/" + flightId + "/status"), """
                    {"status": "%s"}""".formatted(status)).andExpect(status().isOk());

            move(flightId, "F-PLA2")
                    .andExpect(status().isUnprocessableContent())
                    .andExpect(jsonPath("$.detail",
                            is("The aircraft of flight PL828 can no longer change: its status is " + status)));
        }
    }

    @Test
    void pilotsCannotMoveAFlight() throws Exception {
        long flightId = createFlight("PL829", "F-PLA1", null);

        mockMvc.perform(patch("/api/flights/" + flightId + "/aircraft").with(TestJwt.pilot())
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"aircraftId": null}"""))
                .andExpect(status().isForbidden());
    }

    // --- utilitaires ---------------------------------------------------------------------------

    private ResultActions move(long flightId, String registration) throws Exception {
        return send(patch("/api/flights/" + flightId + "/aircraft"), """
                {"aircraftId": %s}""".formatted(registration == null ? "null" : aircraftId(registration)));
    }

    /** Vol CDG → NCE du jour de test, de 08:00 à 10:00 UTC. */
    private long createFlight(String number, String registration, String captainLicense) throws Exception {
        String json = send(post("/api/flights"), """
                {"flightNumber": "%s", "departureAirportId": %d, "arrivalAirportId": %d,
                 "scheduledDeparture": "%sT08:00:00Z", "scheduledArrival": "%sT10:00:00Z",
                 "aircraftId": %d, "captainId": %s}""".formatted(number, findId("/api/airports", "iataCode", "CDG"),
                findId("/api/airports", "iataCode", "NCE"), DAY, DAY, aircraftId(registration),
                captainLicense == null ? "null" : findId("/api/pilots", "licenseNumber", captainLicense)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(json, "$.id")).longValue();
    }

    private ResultActions send(MockHttpServletRequestBuilder request, String json) throws Exception {
        return mockMvc.perform(request.contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private long aircraftId(String registration) throws Exception {
        return findId("/api/aircraft", "registration", registration);
    }

    private long findId(String url, String field, String value) throws Exception {
        String json = mockMvc.perform(get(url)).andReturn().getResponse().getContentAsString();
        List<Number> ids = JsonPath.read(json, "$[?(@.%s == '%s')].id".formatted(field, value));
        return ids.getFirst().longValue();
    }
}
