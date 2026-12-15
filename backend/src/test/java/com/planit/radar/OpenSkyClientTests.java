package com.planit.radar;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class OpenSkyClientTests {

    private static final String URL = "http://opensky";
    private static final String STATES = """
            {"time": 1797354943, "states": [
              ["3c4b32", "DLH717  ", "Germany", 1797354940, 1797354943, 9.7568, 53.5617, 11887.2, false, 248.47, 172.62, 0, null, 12000, "1000", false, 0],
              ["abc123", "", "Spain", 1797354940, 1797354943, 1.0, 2.0, 100.0, false, 10.0, 90.0, 0, null, 100, null, false, 0],
              ["def456", "XYZ1    ", "Spain", null, 1797354943, null, null, null, true, null, null, null, null, null, null, false, 0]
            ]}""";

    private MockRestServiceServer server;
    private OpenSkyClient client;
    private Instant now = Instant.parse("2026-12-15T12:00:00Z");

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        Clock clock = new Clock() {
            @Override public java.time.ZoneId getZone() { return ZoneOffset.UTC; }
            @Override public Clock withZone(java.time.ZoneId zone) { return this; }
            @Override public Instant instant() { return now; }
        };
        client = new OpenSkyClient(builder, URL, 120, clock);
    }

    @Test
    void readsTheAircraftByCallsignAndSkipsIncompleteRows() {
        server.expect(once(), requestTo(URL + "/states/all")).andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(STATES, MediaType.APPLICATION_JSON));

        Map<String, AircraftState> states = client.states();

        assertThat(states).containsOnlyKeys("DLH717");
        AircraftState dlh = states.get("DLH717");
        assertThat(dlh.latitude()).isEqualTo(53.5617);
        assertThat(dlh.longitude()).isEqualTo(9.7568);
        assertThat(dlh.headingDegrees()).isEqualTo(172.62);
        assertThat(dlh.altitudeMeters()).isEqualTo(11887.2);
        assertThat(dlh.onGround()).isFalse();
        assertThat(dlh.observedAt()).isEqualTo(Instant.ofEpochSecond(1797354940));
        server.verify();
    }

    @Test
    void callsTheServiceOnlyOncePerCacheDelay() {
        server.expect(once(), requestTo(URL + "/states/all")).andRespond(withSuccess(STATES, MediaType.APPLICATION_JSON));
        client.states();
        now = now.plusSeconds(60);
        client.states();
        server.verify();

        server.reset();
        server.expect(once(), requestTo(URL + "/states/all")).andRespond(withSuccess(STATES, MediaType.APPLICATION_JSON));
        now = now.plusSeconds(61);
        client.states();
        server.verify();
    }

    @Test
    void keepsThePreviousDataAndWaitsWhenTheQuotaIsReached() {
        server.expect(once(), requestTo(URL + "/states/all")).andRespond(withSuccess(STATES, MediaType.APPLICATION_JSON));
        client.states();

        server.reset();
        server.expect(once(), requestTo(URL + "/states/all")).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        now = now.plusSeconds(121);
        assertThat(client.states()).containsOnlyKeys("DLH717");

        // Pas de nouvel appel avant la fin du délai, même après un échec.
        now = now.plusSeconds(30);
        assertThat(client.states()).containsOnlyKeys("DLH717");
        server.verify();
    }

    @Test
    void returnsNothingWhenTheServiceIsDownFromTheStart() {
        server.expect(once(), requestTo(URL + "/states/all")).andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
        assertThat(client.states()).isEmpty();
    }
}
