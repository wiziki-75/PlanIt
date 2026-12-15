package com.planit;

import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
 * Règles de création et d'affectation d'un vol (PLANIT-6) non couvertes par BusinessRulesIntegrationTests :
 * trajet et horaires, équipage, visite médicale à la date du vol, annulation, affectation différée.
 * Chaque test est annulé à la fin (rollback).
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@Transactional
class FlightRulesIntegrationTests {

    /** Jour libre de tout vol, maintenance ou absence de démo (comme dans BusinessRulesIntegrationTests). */
    private static final LocalDate DAY = LocalDate.now(ZoneOffset.UTC).plusDays(60);
    private static final String DEPARTURE = DAY + "T08:00:00Z";
    private static final String ARRIVAL = DAY + "T10:00:00Z";

    @Autowired
    private WebApplicationContext context;

    private MockMvc mockMvc;

    @BeforeEach
    void authenticateAsPlanner() {
        mockMvc = TestJwt.mockMvc(context, TestJwt.planner());
    }

    @Test
    void createsAFlightWithoutAircraftNorCrewAndAssignsThemLater() throws Exception {
        long flightId = id(createFlight("PL801", "CDG", "NCE", DEPARTURE, ARRIVAL, null, null, null)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status", is("SCHEDULED")))
                .andExpect(jsonPath("$.aircraft", nullValue()))
                .andExpect(jsonPath("$.captain", nullValue())));

        updateFlight(flightId, "PL801", "F-PLA1", "FR-ATPL-0001", "FR-CPL-0004")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.aircraft.registration", is("F-PLA1")))
                .andExpect(jsonPath("$.captain.fullName", is("Claire Martin")))
                .andExpect(jsonPath("$.firstOfficer.fullName", is("Lucas Petit")));
    }

    @Test
    void refusesTheSameDepartureAndArrivalAirport() throws Exception {
        createFlight("PL802", "CDG", "CDG", DEPARTURE, ARRIVAL, null, null, null)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail", is("Departure and arrival airports must be different")));
    }

    @Test
    void refusesAnArrivalAtOrBeforeTheDeparture() throws Exception {
        for (String arrival : List.of(DEPARTURE, DAY + "T07:00:00Z")) {
            createFlight("PL803", "CDG", "NCE", DEPARTURE, arrival, null, null, null)
                    .andExpect(status().isUnprocessableContent())
                    .andExpect(jsonPath("$.detail", is("The scheduled arrival must be after the scheduled departure")));
        }
    }

    @Test
    void refusesTheSamePilotAsCaptainAndFirstOfficer() throws Exception {
        createFlight("PL804", "CDG", "NCE", DEPARTURE, ARRIVAL, "F-PLA1", "FR-ATPL-0001", "FR-ATPL-0001")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail", is("The captain and the first officer must be different pilots")));
    }

    @Test
    void refusesACaptainWithoutTheCaptainRankWithItsReason() throws Exception {
        createFlight("PL805", "CDG", "NCE", DEPARTURE, ARRIVAL, null, "FR-CPL-0004", null)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail", is("Pilot Lucas Petit does not have the CAPTAIN rank")));
    }

    @Test
    void repeatsAFlightNumberEveryDayButNotAtTheSameDepartureTime() throws Exception {
        createFlight("PL806", "CDG", "NCE", DEPARTURE, ARRIVAL, null, null, null).andExpect(status().isCreated());

        createFlight("PL806", "CDG", "NCE", DEPARTURE, ARRIVAL, null, null, null)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail", is("Flight PL806 already exists at this departure time")));
        createFlight("PL806", "CDG", "NCE", DAY.plusDays(1) + "T08:00:00Z", DAY.plusDays(1) + "T10:00:00Z",
                null, null, null).andExpect(status().isCreated());
    }

    @Test
    void storesTimesInUtcAndGivesTheTimezoneOfEachAirport() throws Exception {
        // 09:00 à Paris (UTC+1 en hiver, UTC+2 en été) : l'API renvoie l'instant en UTC.
        String departure = DAY + "T09:00:00+01:00";
        String arrival = DAY + "T13:30:00-05:00";
        createFlight("PL807", "CDG", "JFK", departure, arrival, null, null, null)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.scheduledDeparture", is(DAY + "T08:00:00Z")))
                .andExpect(jsonPath("$.scheduledArrival", is(DAY + "T18:30:00Z")))
                .andExpect(jsonPath("$.departureAirport.timezone", is("Europe/Paris")))
                .andExpect(jsonPath("$.arrivalAirport.timezone", is("America/New_York")));
    }

    @Test
    void refusesAPilotWhoseMedicalCertificateExpiresBeforeTheFlight() throws Exception {
        setMedicalExpiry("FR-ATPL-0002", DAY.minusDays(1));

        createFlight("PL808", "CDG", "NCE", DEPARTURE, ARRIVAL, null, "FR-ATPL-0002", null)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail",
                        is("The medical certificate of pilot Karim Benali is not valid on " + DAY)));
    }

    @Test
    void acceptsAMedicalCertificateValidUntilTheFlightDay() throws Exception {
        setMedicalExpiry("FR-ATPL-0002", DAY);

        createFlight("PL809", "CDG", "NCE", DEPARTURE, ARRIVAL, null, "FR-ATPL-0002", null)
                .andExpect(status().isCreated());
    }

    @Test
    void checksTheMedicalCertificateOnTheLocalArrivalDate() throws Exception {
        setMedicalExpiry("FR-ATPL-0002", DAY);

        // Arrivée à New York le lendemain à 01:00 heure locale (06:00 UTC) : visite expirée.
        createFlight("PL810", "CDG", "JFK", DAY + "T20:00:00Z", DAY.plusDays(1) + "T06:00:00Z",
                null, "FR-ATPL-0002", null)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail",
                        is("The medical certificate of pilot Karim Benali is not valid on " + DAY.plusDays(1))));

        // Arrivée le même soir à 22:00 heure locale, soit le lendemain 03:00 UTC : visite encore valide.
        createFlight("PL811", "CDG", "JFK", DAY + "T20:00:00Z", DAY.plusDays(1) + "T03:00:00Z",
                null, "FR-ATPL-0002", null)
                .andExpect(status().isCreated());
    }

    @Test
    void aCancelledFlightStaysVisibleAndFreesItsAircraftAndCrew() throws Exception {
        long flightId = id(createFlight("PL812", "CDG", "NCE", DEPARTURE, ARRIVAL,
                "F-PLA1", "FR-ATPL-0001", "FR-CPL-0004").andExpect(status().isCreated()));
        createFlight("PL813", "CDG", "NCE", DEPARTURE, ARRIVAL, "F-PLA1", "FR-ATPL-0001", "FR-CPL-0004")
                .andExpect(status().isConflict());

        send(patch("/api/flights/" + flightId + "/status"), """
                {"status": "CANCELLED"}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("CANCELLED")));

        // Toujours visible, avec son affectation conservée pour l'historique.
        mockMvc.perform(get("/api/flights/" + flightId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("CANCELLED")))
                .andExpect(jsonPath("$.aircraft.registration", is("F-PLA1")))
                .andExpect(jsonPath("$.captain.fullName", is("Claire Martin")));
        mockMvc.perform(get("/api/flights").param("status", "CANCELLED"))
                .andExpect(jsonPath("$[*].flightNumber", hasItem("PL812")));

        // L'avion et l'équipage sont libres pour un autre vol sur le même créneau.
        createFlight("PL813", "CDG", "NCE", DEPARTURE, ARRIVAL, "F-PLA1", "FR-ATPL-0001", "FR-CPL-0004")
                .andExpect(status().isCreated());
    }

    @Test
    void resumingACancelledFlightChecksItsAssignmentsAgain() throws Exception {
        long cancelledId = id(createFlight("PL814", "CDG", "NCE", DEPARTURE, ARRIVAL,
                "F-PLA1", "FR-ATPL-0001", null).andExpect(status().isCreated()));
        send(patch("/api/flights/" + cancelledId + "/status"), """
                {"status": "CANCELLED"}""").andExpect(status().isOk());
        createFlight("PL815", "CDG", "NCE", DEPARTURE, ARRIVAL, "F-PLA1", null, null)
                .andExpect(status().isCreated());

        send(patch("/api/flights/" + cancelledId + "/status"), """
                {"status": "SCHEDULED"}""")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail", is("Aircraft F-PLA1 is already assigned to another flight at this time")));
    }

    @Test
    void filtersFlightsByStatusAirportAircraftAndPeriod() throws Exception {
        createFlight("PL816", "CDG", "NCE", DEPARTURE, ARRIVAL, "F-PLA1", null, null).andExpect(status().isCreated());
        createFlight("PL817", "LYS", "TLS", DEPARTURE, ARRIVAL, null, null, null).andExpect(status().isCreated());
        String from = DAY + "T00:00:00Z";
        String to = DAY.plusDays(1) + "T00:00:00Z";

        mockMvc.perform(get("/api/flights").param("from", from).param("to", to))
                .andExpect(jsonPath("$[*].flightNumber", containsInAnyOrder("PL816", "PL817")));
        mockMvc.perform(get("/api/flights").param("from", from).param("to", to)
                        .param("airportId", String.valueOf(airportId("NCE"))))
                .andExpect(jsonPath("$[*].flightNumber", is(List.of("PL816"))));
        mockMvc.perform(get("/api/flights").param("from", from).param("to", to)
                        .param("aircraftId", String.valueOf(aircraftId("F-PLA1"))))
                .andExpect(jsonPath("$[*].flightNumber", is(List.of("PL816"))));
        mockMvc.perform(get("/api/flights").param("from", from).param("to", to).param("status", "CANCELLED"))
                .andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(get("/api/flights").param("from", to))
                .andExpect(jsonPath("$[*].flightNumber", not(hasItem("PL816"))));
    }

    // --- utilitaires ---------------------------------------------------------------------------

    private ResultActions createFlight(String number, String from, String to, String departure, String arrival,
                                       String registration, String captainLicense, String firstOfficerLicense)
            throws Exception {
        return send(post("/api/flights"), flightJson(number, from, to, departure, arrival, registration,
                captainLicense, firstOfficerLicense));
    }

    private ResultActions updateFlight(long id, String number, String registration, String captainLicense,
                                       String firstOfficerLicense) throws Exception {
        return send(put("/api/flights/" + id), flightJson(number, "CDG", "NCE", DEPARTURE, ARRIVAL, registration,
                captainLicense, firstOfficerLicense));
    }

    private String flightJson(String number, String from, String to, String departure, String arrival,
                              String registration, String captainLicense, String firstOfficerLicense)
            throws Exception {
        return """
                {"flightNumber": "%s", "departureAirportId": %d, "arrivalAirportId": %d,
                 "scheduledDeparture": "%s", "scheduledArrival": "%s",
                 "aircraftId": %s, "captainId": %s, "firstOfficerId": %s}""".formatted(
                number, airportId(from), airportId(to), departure, arrival,
                registration == null ? "null" : aircraftId(registration),
                captainLicense == null ? "null" : pilotId(captainLicense),
                firstOfficerLicense == null ? "null" : pilotId(firstOfficerLicense));
    }

    /** Change la date de fin de visite médicale d'un pilote, sans toucher au reste de son profil. */
    private void setMedicalExpiry(String licenseNumber, LocalDate expiry) throws Exception {
        long pilotId = pilotId(licenseNumber);
        String pilot = mockMvc.perform(get("/api/pilots/" + pilotId)).andReturn().getResponse().getContentAsString();
        List<Number> qualificationIds = JsonPath.read(pilot, "$.qualifications[*].id");
        send(put("/api/pilots/" + pilotId), """
                {"licenseNumber": "%s", "birthDate": "%s", "rank": "%s", "medicalExpiryDate": "%s",
                 "flightHours": %s, "qualificationIds": %s}""".formatted(
                licenseNumber, JsonPath.read(pilot, "$.birthDate"), JsonPath.read(pilot, "$.rank"), expiry,
                JsonPath.read(pilot, "$.flightHours").toString(), qualificationIds))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.medicalExpiryDate", is(expiry.toString())));
    }

    private ResultActions send(MockHttpServletRequestBuilder request, String json) throws Exception {
        return mockMvc.perform(request.contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private static long id(ResultActions result) throws Exception {
        return ((Number) JsonPath.read(result.andReturn().getResponse().getContentAsString(), "$.id")).longValue();
    }

    private long airportId(String iata) throws Exception {
        return findId("/api/airports", "iataCode", iata);
    }

    private long aircraftId(String registration) throws Exception {
        return findId("/api/aircraft", "registration", registration);
    }

    private long pilotId(String licenseNumber) throws Exception {
        return findId("/api/pilots", "licenseNumber", licenseNumber);
    }

    private long findId(String url, String field, String value) throws Exception {
        String json = mockMvc.perform(get(url)).andReturn().getResponse().getContentAsString();
        List<Number> ids = JsonPath.read(json, "$[?(@.%s == '%s')].id".formatted(field, value));
        return ids.getFirst().longValue();
    }
}
