package com.planit;

import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.planit.user.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.context.WebApplicationContext;

/** PLANIT-3 : un admin désactive un compte sans le supprimer, puis peut le réactiver. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class UserDeactivationIntegrationTests {

    @Autowired
    private WebApplicationContext context;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = TestJwt.mockMvc(context, TestJwt.admin());
    }

    @Test
    void aDeactivatedAccountKeepsItsDataButLosesAccessUntilReactivated() throws Exception {
        var pilot = TestJwt.as("nina.roux", "nina.roux@planit.demo", UserRole.PILOT);
        String created = mockMvc.perform(post("/api/users").contentType(MediaType.APPLICATION_JSON).content("""
                        {"lastName": "Roux", "firstName": "Nina", "email": "nina.roux@planit.demo", "role": "PILOT"}"""))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.active", is(true)))
                .andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(created, "$.id")).longValue();
        mockMvc.perform(get("/api/flights").with(pilot)).andExpect(status().isOk());

        mockMvc.perform(post("/api/users/" + id + "/deactivate"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active", is(false)));
        mockMvc.perform(get("/api/flights").with(pilot))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail", is("This account is deactivated")));
        mockMvc.perform(get("/api/users/" + id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email", is("nina.roux@planit.demo")));

        mockMvc.perform(post("/api/users/" + id + "/reactivate"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active", is(true)));
        mockMvc.perform(get("/api/flights").with(pilot)).andExpect(status().isOk());
    }

    @Test
    void anAdminCannotDeactivateHisOwnAccount() throws Exception {
        String me = mockMvc.perform(get("/api/me")).andReturn().getResponse().getContentAsString();
        long adminId = ((Number) JsonPath.read(me, "$.userId")).longValue();

        mockMvc.perform(post("/api/users/" + adminId + "/deactivate"))
                .andExpect(status().isUnprocessableContent());
    }

    @Test
    void onlyAnAdminCanDeactivateAnAccount() throws Exception {
        mockMvc.perform(post("/api/users/1/deactivate").with(TestJwt.planner())).andExpect(status().isForbidden());
    }
}