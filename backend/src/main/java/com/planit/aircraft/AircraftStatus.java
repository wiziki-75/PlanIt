package com.planit.aircraft;

/**
 * Disponibilité d'un avion, calculée (non stockée) :
 * OUT_OF_SERVICE si l'avion n'est pas actif, IN_MAINTENANCE si une maintenance est en cours, sinon AVAILABLE.
 */
public enum AircraftStatus {
    AVAILABLE,
    IN_MAINTENANCE,
    OUT_OF_SERVICE
}
