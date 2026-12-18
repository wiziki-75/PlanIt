package com.planit.radar;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

class CallsignsTests {

    @Test
    void turnsAnIataFlightNumberIntoAnIcaoCallsign() {
        assertThat(Callsigns.candidates("AF1180")).containsExactly("AFR1180");
        assertThat(Callsigns.candidates("af1180")).containsExactly("AFR1180");
        assertThat(Callsigns.candidates("U2123")).containsExactly("EZY123");
    }

    @Test
    void triesTheNumberWithAndWithoutLeadingZeros() {
        assertThat(Callsigns.candidates("AF006")).containsExactly("AFR006", "AFR6");
    }

    @Test
    void acceptsAnIcaoCallsignDirectly() {
        assertThat(Callsigns.candidates("DLH717")).containsExactly("DLH717");
    }

    @Test
    void ignoresFlightsOfUnknownAirlines() {
        assertThat(Callsigns.candidates("PL101")).isEqualTo(List.of());
        assertThat(Callsigns.candidates("")).isEmpty();
        assertThat(Callsigns.candidates(null)).isEmpty();
    }
}
