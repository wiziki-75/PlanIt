package com.planit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

/**
 * PLANIT-9 : un pilote ne voit que ses vols, et c'est l'API qui l'impose.
 * Claire Martin (FR-ATPL-0001) vole sur PL101, PL102 et PL302 dans le jeu de démo ; Karim Benali sur PL201.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@Transactional
class PilotFlightAccessIntegrationTests {

    @Autowired
    private WebApplicationContext context;

    private MockMvc asPlanner;
    private MockMvc asPilot;

    @BeforeEach
    void setUp() {
        asPlanner = TestJwt.mockMvc(context, TestJwt.planner());
        asPilot = TestJwt.mockMvc(context, TestJwt.pilot());
    }

    @Test
    void aPilotOnlyGetsTheFlightsTheyFly() throws Exception {
        long claire = pilotId("FR-ATPL-0001");

        String json = asPilot.perform(get("/api/flights"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].flightNumber", hasItem("PL101")))
                .andExpect(jsonPath("$[*].flightNumber", hasItem("PL302")))
                .andExpect(jsonPath("$[*].flightNumber", not(hasItem("PL201"))))
                .andReturn().getResponse().getContentAsString();

        List<Map<String, Object>> flights = JsonPath.read(json, "$");
        assertThat(flights).isNotEmpty().allSatisfy(flight ->
                assertThat(List.of(crewId(flight, "captain"), crewId(flight, "firstOfficer")))
                        .as("crew of %s", flight.get("flightNumber"))
                        .contains(claire));
    }

    @Test
    void thePilotIdFilterCannotShowTheFlightsOfAnotherPilot() throws Exception {
        String karim = String.valueOf(pilotId("FR-ATPL-0002"));

        asPilot.perform(get("/api/flights").param("pilotId", karim))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].flightNumber", not(hasItem("PL201"))))
                .andExpect(jsonPath("$[*].captain.fullName", everyItem(is("Claire Martin"))));
    }

    @Test
    void theOtherFiltersStillApplyToThePilotFlights() throws Exception {
        asPilot.perform(get("/api/flights").param("status", "ARRIVED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].flightNumber", hasItem("PL101")))
                .andExpect(jsonPath("$[*].status", everyItem(is("ARRIVED"))));
    }

    @Test
    void aPilotCanOpenTheirFlightButNotTheFlightOfAnotherPilot() throws Exception {
        asPilot.perform(get("/api/flights/" + flightId("PL101")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.flightNumber", is("PL101")));

        // 404 et non 403 : le pilote n'apprend même pas que le vol existe.
        asPilot.perform(get("/api/flights/" + flightId("PL201")))
                .andExpect(status().isNotFound());
    }

    @Test
    void plannersStillSeeEveryFlight() throws Exception {
        asPlanner.perform(get("/api/flights"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].flightNumber", hasItem("PL101")))
                .andExpect(jsonPath("$[*].flightNumber", hasItem("PL201")));
        asPlanner.perform(get("/api/flights/" + flightId("PL201"))).andExpect(status().isOk());
    }

    @Test
    void aPilotAccountWithoutPilotProfileHasNoFlight() throws Exception {
        MockMvc newcomer = TestJwt.mockMvc(context,
                TestJwt.as("sans.profil", "sans.profil@planit.demo", com.planit.user.UserRole.PILOT));

        newcomer.perform(get("/api/flights"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(0)));
        newcomer.perform(get("/api/flights/" + flightId("PL101"))).andExpect(status().isNotFound());
    }

    /** Id du commandant ou du copilote d'un vol renvoyé par l'API ; -1 s'il n'est pas affecté. */
    @SuppressWarnings("unchecked")
    private static long crewId(Map<String, Object> flight, String role) {
        Map<String, Object> pilot = (Map<String, Object>) flight.get(role);
        return pilot == null ? -1 : ((Number) pilot.get("id")).longValue();
    }

    private long pilotId(String licenseNumber) throws Exception {
        return findId("/api/pilots", "licenseNumber", licenseNumber);
    }

    private long flightId(String flightNumber) throws Exception {
        return findId("/api/flights", "flightNumber", flightNumber);
    }

    /** Recherche faite en planificateur, qui voit tout. */
    private long findId(String url, String field, String value) throws Exception {
        String json = asPlanner.perform(get(url)).andReturn().getResponse().getContentAsString();
        List<Number> ids = JsonPath.read(json, "$[?(@.%s == '%s')].id".formatted(field, value));
        return ids.getFirst().longValue();
    }
}
