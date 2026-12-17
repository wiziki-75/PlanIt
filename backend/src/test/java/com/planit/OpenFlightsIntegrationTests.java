package com.planit;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;

import com.jayway.jsonpath.JsonPath;
import com.planit.user.UserRole;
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
 * PLANIT-9 : vols ouverts (équipage incomplet) pour les demandes d'affectation.
 * Un pilote ne voit que ses vols, mais peut demander un vol où il reste une place pour lui.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@Transactional
class OpenFlightsIntegrationTests {

    /** Jour libre de tout vol, maintenance ou absence de démo. */
    private static final LocalDate DAY = LocalDate.now(ZoneOffset.UTC).plusDays(60);

    @Autowired
    private WebApplicationContext context;

    private MockMvc asPlanner;
    /** Claire Martin, commandant de bord. */
    private MockMvc asCaptain;
    /** Lucas Petit, copilote. */
    private MockMvc asFirstOfficer;

    @BeforeEach
    void setUp() {
        asPlanner = TestJwt.mockMvc(context, TestJwt.planner());
        asCaptain = TestJwt.mockMvc(context, TestJwt.pilot());
        asFirstOfficer = TestJwt.mockMvc(context,
                TestJwt.as("lucas.petit", "lucas.petit@planit.demo", UserRole.PILOT));
    }

    @Test
    void listsUpcomingFlightsWithAFreeCrewSeatAsAShortSummary() throws Exception {
        createFlight("PL901", "08:00", null, null);
        createFlight("PL902", "11:00", "FR-ATPL-0002", "FR-CPL-0005"); // équipage complet

        asPlanner.perform(get("/api/flights/open"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.flightNumber == 'PL901')].openSeats[*]", is(List.of("CAPTAIN", "FIRST_OFFICER"))))
                .andExpect(jsonPath("$[?(@.flightNumber == 'PL901')].departureAirport.iataCode", hasItem("CDG")))
                .andExpect(jsonPath("$[*].flightNumber", not(hasItem("PL902"))))
                // Résumé seulement : ni avion ni équipage.
                .andExpect(jsonPath("$[0].aircraft").doesNotExist())
                .andExpect(jsonPath("$[0].captain").doesNotExist());
    }

    @Test
    void aPilotOnlySeesTheFlightsWhereTheyCanTakeASeat() throws Exception {
        createFlight("PL903", "08:00", null, "FR-CPL-0005");          // place de commandant
        createFlight("PL904", "11:00", "FR-ATPL-0002", null);         // place de copilote
        createFlight("PL905", "14:00", "FR-ATPL-0001", null);         // Claire y est déjà

        asCaptain.perform(get("/api/flights/open"))
                .andExpect(jsonPath("$[*].flightNumber", hasItem("PL903")))
                .andExpect(jsonPath("$[*].flightNumber", hasItem("PL904")))
                .andExpect(jsonPath("$[*].flightNumber", not(hasItem("PL905"))));

        // Un copilote ne peut pas prendre une place de commandant.
        asFirstOfficer.perform(get("/api/flights/open"))
                .andExpect(jsonPath("$[*].flightNumber", not(hasItem("PL903"))))
                .andExpect(jsonPath("$[*].flightNumber", hasItem("PL904")))
                .andExpect(jsonPath("$[*].flightNumber", hasItem("PL905")));
    }

    @Test
    void cancelledFlightsAreNotOpen() throws Exception {
        long flightId = createFlight("PL906", "08:00", null, null);
        send(asPlanner, patch("/api/flights/" + flightId + "/status"), """
                {"status": "CANCELLED"}""").andExpect(status().isOk());

        asPlanner.perform(get("/api/flights/open"))
                .andExpect(jsonPath("$[*].flightNumber", not(hasItem("PL906"))));
    }

    @Test
    void aPilotAccountWithoutPilotProfileHasNoOpenFlight() throws Exception {
        createFlight("PL907", "08:00", null, null);
        MockMvc newcomer = TestJwt.mockMvc(context,
                TestJwt.as("sans.profil", "sans.profil@planit.demo", UserRole.PILOT));

        newcomer.perform(get("/api/flights/open")).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void aFlightRequestOnlyTargetsAnOpenFlight() throws Exception {
        long claire = pilotId("FR-ATPL-0001");
        long open = createFlight("PL908", "08:00", null, "FR-CPL-0005");
        long full = createFlight("PL909", "11:00", "FR-ATPL-0002", "FR-CPL-0007");

        requestAssignment(claire, open)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.flight.flightNumber", is("PL908")));
        requestAssignment(claire, full)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail", is("Flight PL909 has no free crew seat for this pilot")));
    }

    // --- utilitaires ---------------------------------------------------------------------------

    /** Vol CDG → NCE du jour DAY, de 2 h, créé par le planificateur. */
    private long createFlight(String number, String departureTime, String captainLicense, String firstOfficerLicense)
            throws Exception {
        String departure = DAY + "T" + departureTime + ":00Z";
        String arrival = DAY + "T" + String.format("%02d", Integer.parseInt(departureTime.substring(0, 2)) + 2)
                + departureTime.substring(2) + ":00Z";
        String json = send(asPlanner, post("/api/flights"), """
                {"flightNumber": "%s", "departureAirportId": %d, "arrivalAirportId": %d,
                 "scheduledDeparture": "%s", "scheduledArrival": "%s",
                 "captainId": %s, "firstOfficerId": %s}""".formatted(
                number, airportId("CDG"), airportId("NCE"), departure, arrival,
                captainLicense == null ? "null" : pilotId(captainLicense),
                firstOfficerLicense == null ? "null" : pilotId(firstOfficerLicense)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(json, "$.id")).longValue();
    }

    private ResultActions requestAssignment(long pilotId, long flightId) throws Exception {
        return send(asCaptain, post("/api/crew-requests"), """
                {"pilotId": %d, "type": "FLIGHT_ASSIGNMENT", "flightId": %d}""".formatted(pilotId, flightId));
    }

    private static ResultActions send(MockMvc mockMvc, MockHttpServletRequestBuilder request, String json)
            throws Exception {
        return mockMvc.perform(request.contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private long airportId(String iata) throws Exception {
        return findId("/api/airports", "iataCode", iata);
    }

    private long pilotId(String licenseNumber) throws Exception {
        return findId("/api/pilots", "licenseNumber", licenseNumber);
    }

    private long findId(String url, String field, String value) throws Exception {
        String json = asPlanner.perform(get(url)).andReturn().getResponse().getContentAsString();
        List<Number> ids = JsonPath.read(json, "$[?(@.%s == '%s')].id".formatted(field, value));
        return ids.getFirst().longValue();
    }
}
