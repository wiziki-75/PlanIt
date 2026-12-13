package com.planit;

import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Vérifie que le jeu de démo est chargé au démarrage et exposé par l'API.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class ApiIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void demoDataIsLoadedAtStartup() throws Exception {
        mockMvc.perform(get("/api/airports")).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(9)));
        mockMvc.perform(get("/api/aircraft")).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(6)));
        mockMvc.perform(get("/api/pilots")).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(7)));
        mockMvc.perform(get("/api/flights")).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(9)));
    }

    @Test
    void flightsExposeTheirAirportsAndCrew() throws Exception {
        mockMvc.perform(get("/api/flights"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].flightNumber").isString())
                .andExpect(jsonPath("$[0].departureAirport.iataCode").isString())
                .andExpect(jsonPath("$[0].arrivalAirport.iataCode").isString());
    }

    @Test
    void unknownResourceReturnsProblemDetail() throws Exception {
        mockMvc.perform(get("/api/flights/999999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.title", is("Resource not found")))
                .andExpect(jsonPath("$.status", is(404)));
    }

    @Test
    void openApiDocumentationIsAvailable() throws Exception {
        mockMvc.perform(get("/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.info.title", is("PlanIt API")))
                .andExpect(jsonPath("$.paths.length()", greaterThan(0)));
    }
}
