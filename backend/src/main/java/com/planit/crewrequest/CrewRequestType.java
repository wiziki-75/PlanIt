package com.planit.crewrequest;

import java.util.EnumSet;
import java.util.Set;

/** Nature d'une demande envoyée par un pilote. */
public enum CrewRequestType {
    /** Congé. */
    LEAVE,
    /** Arrêt maladie. */
    SICK_LEAVE,
    /** Indisponibilité ponctuelle. */
    UNAVAILABILITY,
    /** Demande à être affecté à un vol. */
    FLIGHT_ASSIGNMENT,
    /** Demande à être retiré d'un vol. */
    FLIGHT_WITHDRAWAL,
    /** Signale un problème sur un de ses vols ; le message décrit le problème. */
    FLIGHT_ISSUE;

    /** Absences : une fois approuvées, le pilote ne peut pas être affecté à un vol sur la période. */
    public static final Set<CrewRequestType> ABSENCES = EnumSet.of(LEAVE, SICK_LEAVE, UNAVAILABILITY);

    public boolean isAbsence() {
        return ABSENCES.contains(this);
    }
}
