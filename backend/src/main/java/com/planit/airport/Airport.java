package com.planit.airport;

import java.math.BigDecimal;
import java.time.ZoneId;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

@Entity
public class Airport {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "iata_code", nullable = false, unique = true, length = 3)
    private String iataCode;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String city;

    @Column(nullable = false)
    private String country;

    /** Identifiant IANA du fuseau horaire, par exemple Europe/Paris. */
    @Column(nullable = false)
    private String timezone;

    private BigDecimal latitude;

    private BigDecimal longitude;

    protected Airport() {
    }

    public Airport(String iataCode, String name, String city, String country, String timezone,
                   BigDecimal latitude, BigDecimal longitude) {
        update(iataCode, name, city, country, timezone, latitude, longitude);
    }

    public void update(String iataCode, String name, String city, String country, String timezone,
                       BigDecimal latitude, BigDecimal longitude) {
        this.iataCode = iataCode;
        this.name = name;
        this.city = city;
        this.country = country;
        this.timezone = timezone;
        this.latitude = latitude;
        this.longitude = longitude;
    }

    public ZoneId getZoneId() {
        return ZoneId.of(timezone);
    }

    public Long getId() {
        return id;
    }

    public String getIataCode() {
        return iataCode;
    }

    public String getName() {
        return name;
    }

    public String getCity() {
        return city;
    }

    public String getCountry() {
        return country;
    }

    public String getTimezone() {
        return timezone;
    }

    public BigDecimal getLatitude() {
        return latitude;
    }

    public BigDecimal getLongitude() {
        return longitude;
    }
}
