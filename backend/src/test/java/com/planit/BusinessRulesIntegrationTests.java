package com.planit;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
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
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

/**
 * Vérifie les endpoints d'écriture et les règles métier, sur le jeu de démo.
 * Chaque test est annulé à la fin (rollback) : les tests restent indépendants.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@Transactional
class BusinessRulesIntegrationTests {

    /**
     * Jour libre de tout vol, maintenance ou absence de démo, et où les certificats médicaux
     * de démo (calculés à partir d'aujourd'hui) sont encore valides.
     */
    private static final LocalDate DAY = LocalDate.now(ZoneOffset.UTC).plusDays(60);
    private static final String DEPARTURE = DAY + "T08:00:00Z";
    private static final String ARRIVAL = DAY + "T10:00:00Z";

    @Autowired
    private WebApplicationContext context;

    private MockMvc mockMvc;

    /** Par défaut, les requêtes sont envoyées par un administrateur. */
    @BeforeEach
    void authenticateAsAdmin() {
        mockMvc = TestJwt.mockMvc(context, TestJwt.admin());
    }

    @Test
    void createsAUserWithoutExposingItsPassword() throws Exception {
        send(post("/api/users"), """
                {"lastName": "Nouveau", "firstName": "Pilote", "email": "nouveau@planit.demo",
                 "password": "S3cret!pass", "role": "PILOT"}""")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id", notNullValue()))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        send(post("/api/users"), """
                {"lastName": "Doublon", "firstName": "X", "email": "NOUVEAU@planit.demo",
                 "password": "S3cret!pass", "role": "PLANNER"}""")
                .andExpect(status().isConflict());
    }

    @Test
    void invalidInputReturnsTheInvalidFields() throws Exception {
        send(post("/api/users"), """
                {"lastName": "", "firstName": "X", "email": "not-an-email", "role": "PILOT"}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.lastName", notNullValue()))
                .andExpect(jsonPath("$.errors.email", notNullValue()));
    }

    @Test
    void createsAPilotProfileForAPilotUser() throws Exception {
        long userId = id(send(post("/api/users"), """
                {"lastName": "Garnier", "firstName": "Julie", "email": "julie.garnier@planit.demo",
                 "password": "S3cret!pass", "role": "PILOT"}"""));
        long typeId = aircraftTypeId("A320neo");

        send(post("/api/pilots"), """
                {"userId": %d, "licenseNumber": "FR-CPL-0100", "birthDate": "1995-02-01",
                 "rank": "FIRST_OFFICER", "medicalExpiryDate": "2031-01-01", "flightHours": 1200,
                 "qualificationIds": [%d]}""".formatted(userId, typeId))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.firstName", is("Julie")))
                .andExpect(jsonPath("$.medicalValid", is(true)))
                .andExpect(jsonPath("$.qualifications[0].name", is("A320neo")));

        // Un même utilisateur ne peut avoir qu'un profil pilote.
        send(post("/api/pilots"), """
                {"userId": %d, "licenseNumber": "FR-CPL-0101", "birthDate": "1995-02-01",
                 "rank": "FIRST_OFFICER", "medicalExpiryDate": "2031-01-01", "flightHours": 0}"""
                .formatted(userId))
                .andExpect(status().isConflict());
    }

    @Test
    void createsThePilotAndItsUserInOneStepAndRefusesADuplicateEmail() throws Exception {
        String body = """
                {"firstName": "Julie", "lastName": "Garnier", "email": "%s", "licenseNumber": "%s",
                 "birthDate": "1995-02-01", "rank": "FIRST_OFFICER", "medicalExpiryDate": "2031-01-01",
                 "flightHours": 1200}""";

        send(post("/api/pilots"), body.formatted("julie.garnier@planit.demo", "FR-CPL-0110"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email", is("julie.garnier@planit.demo")))
                .andExpect(jsonPath("$.active", is(true)));

        // Même adresse (casse différente) : refusé avec un message clair, aucun pilote créé.
        send(post("/api/pilots"), body.formatted("JULIE.GARNIER@planit.demo", "FR-CPL-0111"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail", containsString("already exists")));

        // Ni userId ni identité : règle métier.
        send(post("/api/pilots"), """
                {"licenseNumber": "FR-CPL-0112", "birthDate": "1995-02-01", "rank": "FIRST_OFFICER",
                 "medicalExpiryDate": "2031-01-01", "flightHours": 0}""")
                .andExpect(status().isUnprocessableContent());
    }

    @Test
    void deactivatedPilotsAreKeptButCannotBeAssignedToFlights() throws Exception {
        long pilotId = pilotId("FR-CPL-0004");
        long flightId = id(createFlight("PL703", "F-PLA1", "FR-ATPL-0001", "FR-CPL-0004")
                .andExpect(status().isCreated()));

        mockMvc.perform(post("/api/pilots/" + pilotId + "/deactivate"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active", is(false)));

        mockMvc.perform(get("/api/pilots").param("active", "false"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].licenseNumber", is("FR-CPL-0004")));
        mockMvc.perform(get("/api/pilots").param("active", "true")).andExpect(jsonPath("$", hasSize(6)));

        // L'historique reste lisible, mais le pilote ne peut plus être affecté.
        mockMvc.perform(get("/api/flights").param("pilotId", String.valueOf(pilotId)))
                .andExpect(jsonPath("$[?(@.id == %d)]".formatted(flightId), hasSize(1)));
        createFlight("PL704", "F-PLA2", "FR-ATPL-0002", "FR-CPL-0004")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail", containsString("deactivated")));

        mockMvc.perform(post("/api/pilots/" + pilotId + "/reactivate"))
                .andExpect(jsonPath("$.active", is(true)));
        mockMvc.perform(delete("/api/flights/" + flightId)).andExpect(status().isNoContent());
        createFlight("PL704", "F-PLA2", "FR-ATPL-0002", "FR-CPL-0004").andExpect(status().isCreated());
    }

    @Test
    void aircraftStatusIsComputedFromActivityAndMaintenance() throws Exception {
        mockMvc.perform(get("/api/aircraft"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.registration == 'F-PLB1')].status", hasItem("IN_MAINTENANCE")))
                .andExpect(jsonPath("$[?(@.registration == 'F-PLD1')].status", hasItem("OUT_OF_SERVICE")))
                .andExpect(jsonPath("$[?(@.registration == 'F-PLA1')].status", hasItem("AVAILABLE")))
                .andExpect(jsonPath("$[?(@.registration == 'F-PLA1')].aircraftType.name", hasItem("A320neo")));
    }

    @Test
    void schedulesAFlightWithAQualifiedCrew() throws Exception {
        long flightId = id(createFlight("PL701", "F-PLA1", "FR-ATPL-0001", "FR-CPL-0004")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.captain.fullName", is("Claire Martin")))
                .andExpect(jsonPath("$.aircraft.model", is("A320neo"))));

        send(patch("/api/flights/" + flightId + "/status"), """
                {"status": "DELAYED", "delayMinutes": 20}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.delayMinutes", is(20)))
                .andExpect(jsonPath("$.estimatedDeparture", is(DAY + "T08:20:00Z")));

        mockMvc.perform(get("/api/flights").param("pilotId", String.valueOf(pilotId("FR-ATPL-0001"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].flightNumber", hasItem("PL701")));
    }

    @Test
    void refusesAPilotWhoIsNotQualifiedOnTheAircraftType() throws Exception {
        // Lucas Petit n'est qualifié que sur A320neo ; F-PLC1 est un A350-900.
        createFlight("PL702", "F-PLC1", "FR-ATPL-0003", "FR-CPL-0004")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail", is("Pilot Lucas Petit is not qualified on A350-900")));
    }

    @Test
    void refusesAFirstOfficerAsCaptain() throws Exception {
        createFlight("PL703", "F-PLA1", "FR-CPL-0004", null)
                .andExpect(status().isUnprocessableContent());
    }

    @Test
    void refusesAnAircraftOrAPilotAlreadyBusy() throws Exception {
        createFlight("PL704", "F-PLA1", "FR-ATPL-0001", null).andExpect(status().isCreated());

        createFlight("PL705", "F-PLA1", null, null).andExpect(status().isConflict());
        createFlight("PL706", "F-PLA2", "FR-ATPL-0001", null).andExpect(status().isConflict());
    }

    @Test
    void refusesAnOutOfServiceAircraft() throws Exception {
        createFlight("PL707", "F-PLD1", null, null).andExpect(status().isUnprocessableContent());
    }

    @Test
    void maintenanceAndFlightsCannotOverlap() throws Exception {
        createFlight("PL708", "F-PLA3", null, null).andExpect(status().isCreated());

        send(post("/api/maintenances"), """
                {"aircraftId": %d, "startAt": "%sT09:00:00Z", "endAt": "%sT09:00:00Z",
                 "type": "A_CHECK", "description": "Visite A"}""".formatted(aircraftId("F-PLA3"), DAY, DAY.plusDays(1)))
                .andExpect(status().isConflict());

        send(post("/api/maintenances"), """
                {"aircraftId": %d, "startAt": "%sT07:00:00Z", "endAt": "%sT12:00:00Z",
                 "type": "LINE_CHECK", "description": "Visite"}""".formatted(aircraftId("F-PLA2"), DAY, DAY))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status", is("PLANNED")));
        createFlight("PL709", "F-PLA2", null, null).andExpect(status().isConflict());
    }

    @Test
    void faresCannotSellMoreSeatsThanTheAircraftHas() throws Exception {
        long flightId = id(createFlight("PL710", "F-PLA1", null, null)); // A320neo : 186 sièges

        send(post("/api/fares"), """
                {"flightId": %d, "cabinClass": "ECONOMY", "price": 99.90, "seatsSold": 150}""".formatted(flightId))
                .andExpect(status().isCreated());
        send(post("/api/fares"), """
                {"flightId": %d, "cabinClass": "ECONOMY", "price": 50, "seatsSold": 1}""".formatted(flightId))
                .andExpect(status().isConflict());
        send(post("/api/fares"), """
                {"flightId": %d, "cabinClass": "BUSINESS", "price": 300, "seatsSold": 40}""".formatted(flightId))
                .andExpect(status().isUnprocessableContent());

        mockMvc.perform(get("/api/fares").param("flightId", String.valueOf(flightId)))
                .andExpect(jsonPath("$[0].flightNumber", is("PL710")));
    }

    @Test
    void anApprovedAbsenceBlocksAssignmentsAndOnlyPendingRequestsCanBeDecided() throws Exception {
        long pilotId = pilotId("FR-ATPL-0002");
        long requestId = id(send(post("/api/crew-requests"), """
                {"pilotId": %d, "type": "LEAVE", "startDate": "%s", "endDate": "%s",
                 "message": "Vacances"}""".formatted(pilotId, DAY, DAY.plusDays(2)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status", is("PENDING"))));

        mockMvc.perform(post("/api/crew-requests/" + requestId + "/approve"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("APPROVED")));
        mockMvc.perform(post("/api/crew-requests/" + requestId + "/reject"))
                .andExpect(status().isConflict());

        createFlight("PL711", "F-PLA1", "FR-ATPL-0002", null).andExpect(status().isConflict());
    }

    @Test
    void anAbsenceCannotBeApprovedWhileThePilotFlies() throws Exception {
        createFlight("PL712", "F-PLA1", "FR-ATPL-0003", null).andExpect(status().isCreated());
        long requestId = id(send(post("/api/crew-requests"), """
                {"pilotId": %d, "type": "SICK_LEAVE", "startDate": "%s", "endDate": "%s"}"""
                .formatted(pilotId("FR-ATPL-0003"), DAY, DAY)));

        mockMvc.perform(post("/api/crew-requests/" + requestId + "/approve"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail", is("The pilot is assigned to flights during this period: PL712")));
    }

    @Test
    void aFlightRequestNeedsAFlight() throws Exception {
        send(post("/api/crew-requests"), """
                {"pilotId": %d, "type": "FLIGHT_WITHDRAWAL"}""".formatted(pilotId("FR-CPL-0004")))
                .andExpect(status().isUnprocessableContent());
    }

    @Test
    void crudOnAircraftTypesAndAirports() throws Exception {
        long typeId = id(send(post("/api/aircraft-types"), """
                {"name": "E195-E2", "manufacturer": "Embraer", "seatCount": 132,
                 "hourlyFuelConsumption": 1900, "rangeKm": 4800}""")
                .andExpect(status().isCreated()));
        send(put("/api/aircraft-types/" + typeId), """
                {"name": "E195-E2", "manufacturer": "Embraer", "seatCount": 136,
                 "hourlyFuelConsumption": 1900, "rangeKm": 4800}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.seatCount", is(136)));
        mockMvc.perform(delete("/api/aircraft-types/" + typeId)).andExpect(status().isNoContent());
        mockMvc.perform(get("/api/aircraft-types/" + typeId)).andExpect(status().isNotFound());

        send(post("/api/airports"), """
                {"iataCode": "BOD", "name": "Aéroport de Bordeaux-Mérignac", "city": "Bordeaux",
                 "country": "France", "timezone": "Mars/Olympus"}""")
                .andExpect(status().isUnprocessableContent());
        send(post("/api/airports"), """
                {"iataCode": "BOD", "name": "Aéroport de Bordeaux-Mérignac", "city": "Bordeaux",
                 "country": "France", "timezone": "Europe/Paris", "latitude": 44.828333, "longitude": -0.715556}""")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.timezone", is("Europe/Paris")));
    }

    @Test
    void anAirportStillUsedByFlightsCannotBeDeleted() throws Exception {
        mockMvc.perform(delete("/api/airports/" + airportId("CDG")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.title", is("Conflict")));
    }

    @Test
    void swaggerDocumentsEveryResourceAndItsErrors() throws Exception {
        mockMvc.perform(get("/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paths['/api/users']").exists())
                .andExpect(jsonPath("$.paths['/api/aircraft-types/{id}']").exists())
                .andExpect(jsonPath("$.paths['/api/maintenances/{id}/status']").exists())
                .andExpect(jsonPath("$.paths['/api/crew-requests/{id}/approve']").exists())
                .andExpect(jsonPath("$.paths['/api/fares']").exists())
                .andExpect(jsonPath("$.paths['/api/flights/{id}'].get.responses['404']").exists())
                .andExpect(jsonPath("$.paths['/api/crew-requests/{id}/approve'].post.operationId",
                        is("crewRequest_approve")))
                .andExpect(jsonPath("$.components.schemas.ProblemDetail").exists())
                .andExpect(jsonPath("$.components.schemas.User.properties.password").doesNotExist());
    }

    // --- utilitaires ---------------------------------------------------------------------------

    private ResultActions createFlight(String number, String registration, String captainLicense,
                                       String firstOfficerLicense) throws Exception {
        return send(post("/api/flights"), """
                {"flightNumber": "%s", "departureAirportId": %d, "arrivalAirportId": %d,
                 "scheduledDeparture": "%s", "scheduledArrival": "%s",
                 "aircraftId": %s, "captainId": %s, "firstOfficerId": %s}""".formatted(
                number, airportId("CDG"), airportId("NCE"), DEPARTURE, ARRIVAL,
                registration == null ? "null" : aircraftId(registration),
                captainLicense == null ? "null" : pilotId(captainLicense),
                firstOfficerLicense == null ? "null" : pilotId(firstOfficerLicense)));
    }

    private ResultActions send(org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder request,
                               String json) throws Exception {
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

    private long aircraftTypeId(String name) throws Exception {
        return findId("/api/aircraft-types", "name", name);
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
