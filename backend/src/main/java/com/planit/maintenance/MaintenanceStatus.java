package com.planit.maintenance;

import java.util.EnumSet;
import java.util.Set;

public enum MaintenanceStatus {
    PLANNED,
    IN_PROGRESS,
    COMPLETED,
    CANCELLED;

    /** Statuts pour lesquels l'avion est immobilisé sur le créneau de la maintenance. */
    public static final Set<MaintenanceStatus> BLOCKING = EnumSet.of(PLANNED, IN_PROGRESS);
}
