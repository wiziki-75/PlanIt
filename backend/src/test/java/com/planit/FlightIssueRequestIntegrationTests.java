package com.planit;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
 * PLANIT-9 : un pilote signale un problème sur un de ses vols (demande FLIGHT_ISSUE),
 * que l'admin voit dans les demandes et traite comme les autres.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@Transactional
class FlightIssueRequestIntegrationTests {

    /** Jour libre de tout vol, maintenance ou absence de démo. */
    private static final LocalDate DAY = LocalDate.now(ZoneOffset.UTC).plusDays(60);

    @Autowired
    private WebApplicationContext context;

    private MockMvc asAdmin;
    private MockMvc asPlanner;
    /** Claire Martin. */
    private MockMvc asPilot;

    @BeforeEach
    void setUp() {
        asAdmin = TestJwt.mockMvc(context, TestJwt.admin());
        asPlanner = TestJwt.mockMvc(context, TestJwt.planner());
        asPilot = TestJwt.mockMvc(context, TestJwt.pilot());
    }

    @Test
    void aPilotReportsAnIssueOnTheirFlightAndTheAdminSeesIt() throws Exception {
        long flightId = createFlight("PL931", "08:00", "FR-ATPL-0001");

        String json = reportIssue(pilotId("FR-ATPL-0001"), flightId, "\"Climatisation en panne au poste\"")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.type", is("FLIGHT_ISSUE")))
                .andExpect(jsonPath("$.status", is("PENDING")))
                .andExpect(jsonPath("$.flight.flightNumber", is("PL931")))
                .andExpect(jsonPath("$.startDate", is(DAY.toString())))
                .andReturn().getResponse().getContentAsString();
        long requestId = ((Number) JsonPath.read(json, "$.id")).longValue();

        asAdmin.perform(get("/api/crew-requests"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == %d)].message".formatted(requestId),
                        hasItem("Climatisation en panne au poste")));

        // L'admin traite le signalement ; l'équipage du vol ne change pas.
        asAdmin.perform(post("/api/crew-requests/" + requestId + "/approve"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("APPROVED")));
        asPlanner.perform(get("/api/flights/" + flightId))
                .andExpect(jsonPath("$.captain.fullName", is("Claire Martin")));
    }

    @Test
    void aPilotCannotReportAnIssueOnAFlightTheyDoNotFly() throws Exception {
        long flightId = createFlight("PL932", "08:00", "FR-ATPL-0002");

        reportIssue(pilotId("FR-ATPL-0001"), flightId, "\"Problème\"")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail", is("The pilot is not on the crew of flight PL932")));
    }

    @Test
    void theIssueMustBeDescribed() throws Exception {
        long flightId = createFlight("PL933", "08:00", "FR-ATPL-0001");
        long claire = pilotId("FR-ATPL-0001");

        reportIssue(claire, flightId, "null")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail", is("A message describing the issue is required")));
        reportIssue(claire, flightId, "\"   \"")
                .andExpect(status().isUnprocessableContent());
    }

    @Test
    void theAdminCanRejectAnIssueReport() throws Exception {
        long flightId = createFlight("PL934", "08:00", "FR-ATPL-0001");
        String json = reportIssue(pilotId("FR-ATPL-0001"), flightId, "\"Retard probable\"")
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long requestId = ((Number) JsonPath.read(json, "$.id")).longValue();

        asAdmin.perform(post("/api/crew-requests/" + requestId + "/reject"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("REJECTED")));
    }

    // --- utilitaires ---------------------------------------------------------------------------

    /** Vol CDG → NCE du jour DAY, de 2 h, avec le commandant donné et sans copilote. */
    private long createFlight(String number, String departureTime, String captainLicense) throws Exception {
        String departure = DAY + "T" + departureTime + ":00Z";
        String arrival = DAY + "T" + String.format("%02d", Integer.parseInt(departureTime.substring(0, 2)) + 2)
                + departureTime.substring(2) + ":00Z";
        String json = send(asPlanner, post("/api/flights"), """
                {"flightNumber": "%s", "departureAirportId": %d, "arrivalAirportId": %d,
                 "scheduledDeparture": "%s", "scheduledArrival": "%s", "captainId": %d}""".formatted(
                number, airportId("CDG"), airportId("NCE"), departure, arrival, pilotId(captainLicense)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(json, "$.id")).longValue();
    }

    /** {@code messageJson} : valeur JSON brute du message (chaîne entre guillemets ou null). */
    private ResultActions reportIssue(long pilotId, long flightId, String messageJson) throws Exception {
        return send(asPilot, post("/api/crew-requests"), """
                {"pilotId": %d, "type": "FLIGHT_ISSUE", "flightId": %d, "message": %s}"""
                .formatted(pilotId, flightId, messageJson));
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
