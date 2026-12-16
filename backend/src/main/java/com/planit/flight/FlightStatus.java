package com.planit.flight;

import java.util.EnumSet;
import java.util.Set;

public enum FlightStatus {
    SCHEDULED,
    DELAYED,
    BOARDING,
    DEPARTED,
    ARRIVED,
    CANCELLED;

    /** Statuts où le vol n'est pas encore parti : son avion peut encore changer. */
    public static final Set<FlightStatus> NOT_DEPARTED = EnumSet.of(SCHEDULED, DELAYED, BOARDING);
}
