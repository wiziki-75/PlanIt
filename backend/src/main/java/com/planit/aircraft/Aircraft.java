package com.planit.aircraft;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.planit.aircrafttype.AircraftType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;

@Entity
public class Aircraft {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "aircraft_type_id")
    private AircraftType aircraftType;

    @Column(nullable = false, unique = true)
    private String registration;

    @Column(name = "in_service_date")
    private LocalDate inServiceDate;

    @Column(name = "flight_hours", nullable = false)
    private BigDecimal flightHours;

    /** Faux quand l'avion est retiré du service : il ne peut plus être affecté à un vol. */
    @Column(nullable = false)
    private boolean active;

    protected Aircraft() {
    }

    public Aircraft(AircraftType aircraftType, String registration, LocalDate inServiceDate,
                    BigDecimal flightHours, boolean active) {
        update(aircraftType, registration, inServiceDate, flightHours, active);
    }

    public void update(AircraftType aircraftType, String registration, LocalDate inServiceDate,
                       BigDecimal flightHours, boolean active) {
        this.aircraftType = aircraftType;
        this.registration = registration;
        this.inServiceDate = inServiceDate;
        this.flightHours = flightHours;
        this.active = active;
    }

    public Long getId() {
        return id;
    }

    public AircraftType getAircraftType() {
        return aircraftType;
    }

    public String getRegistration() {
        return registration;
    }

    public LocalDate getInServiceDate() {
        return inServiceDate;
    }

    public BigDecimal getFlightHours() {
        return flightHours;
    }

    public boolean isActive() {
        return active;
    }
}
