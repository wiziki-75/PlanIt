package com.planit.aircrafttype;

import java.math.BigDecimal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Modèle d'avion (A320neo, 737-800…) : caractéristiques communes à tous les avions de ce type. */
@Entity
@Table(name = "aircraft_type")
public class AircraftType {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String manufacturer;

    @Column(name = "seat_count", nullable = false)
    private int seatCount;

    /** Consommation en litres de carburant par heure de vol. */
    @Column(name = "hourly_fuel_consumption")
    private BigDecimal hourlyFuelConsumption;

    @Column(name = "range_km")
    private Integer rangeKm;

    protected AircraftType() {
    }

    public AircraftType(String name, String manufacturer, int seatCount, BigDecimal hourlyFuelConsumption,
                        Integer rangeKm) {
        update(name, manufacturer, seatCount, hourlyFuelConsumption, rangeKm);
    }

    public void update(String name, String manufacturer, int seatCount, BigDecimal hourlyFuelConsumption,
                       Integer rangeKm) {
        this.name = name;
        this.manufacturer = manufacturer;
        this.seatCount = seatCount;
        this.hourlyFuelConsumption = hourlyFuelConsumption;
        this.rangeKm = rangeKm;
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getManufacturer() {
        return manufacturer;
    }

    public int getSeatCount() {
        return seatCount;
    }

    public BigDecimal getHourlyFuelConsumption() {
        return hourlyFuelConsumption;
    }

    public Integer getRangeKm() {
        return rangeKm;
    }
}
