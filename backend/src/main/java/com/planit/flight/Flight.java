package com.planit.flight;

import java.time.Duration;
import java.time.Instant;

import com.planit.aircraft.Aircraft;
import com.planit.airport.Airport;
import com.planit.pilot.Pilot;
import com.planit.pilot.PilotRank;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;

@Entity
public class Flight {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "flight_number", nullable = false)
    private String flightNumber;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "departure_airport_id")
    private Airport departureAirport;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "arrival_airport_id")
    private Airport arrivalAirport;

    @Column(name = "scheduled_departure", nullable = false)
    private Instant scheduledDeparture;

    @Column(name = "scheduled_arrival", nullable = false)
    private Instant scheduledArrival;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "aircraft_id")
    private Aircraft aircraft;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "captain_id")
    private Pilot captain;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "first_officer_id")
    private Pilot firstOfficer;

    @Column(name = "delay_minutes", nullable = false)
    private int delayMinutes;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private FlightStatus status;

    protected Flight() {
    }

    public Flight(String flightNumber, Airport departureAirport, Airport arrivalAirport,
                  Instant scheduledDeparture, Instant scheduledArrival, FlightStatus status) {
        this.flightNumber = flightNumber;
        this.departureAirport = departureAirport;
        this.arrivalAirport = arrivalAirport;
        this.scheduledDeparture = scheduledDeparture;
        this.scheduledArrival = scheduledArrival;
        this.status = status;
    }

    public void update(String flightNumber, Airport departureAirport, Airport arrivalAirport,
                       Instant scheduledDeparture, Instant scheduledArrival, Aircraft aircraft, Pilot captain,
                       Pilot firstOfficer, FlightStatus status, int delayMinutes) {
        this.flightNumber = flightNumber;
        this.departureAirport = departureAirport;
        this.arrivalAirport = arrivalAirport;
        this.scheduledDeparture = scheduledDeparture;
        this.scheduledArrival = scheduledArrival;
        this.aircraft = aircraft;
        this.captain = captain;
        this.firstOfficer = firstOfficer;
        changeStatus(status, delayMinutes);
    }

    /** Null : le vol n'a plus d'avion. */
    public void changeAircraft(Aircraft aircraft) {
        this.aircraft = aircraft;
    }

    public void changeStatus(FlightStatus status, int delayMinutes) {
        this.status = status;
        this.delayMinutes = delayMinutes;
    }

    public boolean isCrewMember(Pilot pilot) {
        return (captain != null && captain.getId().equals(pilot.getId()))
                || (firstOfficer != null && firstOfficer.getId().equals(pilot.getId()));
    }

    /**
     * Vrai si le pilote peut demander à rejoindre le vol : vol à venir pas encore parti, pilote absent
     * de l'équipage, et une place libre pour lui (copilote, ou commandant s'il en a le grade).
     */
    public boolean hasSeatFor(Pilot pilot, Instant now) {
        if (!FlightStatus.NOT_DEPARTED.contains(status) || !scheduledDeparture.isAfter(now) || isCrewMember(pilot)) {
            return false;
        }
        return firstOfficer == null || (captain == null && pilot.getRank() == PilotRank.CAPTAIN);
    }

    public Instant getEstimatedDeparture() {
        return scheduledDeparture.plus(Duration.ofMinutes(delayMinutes));
    }

    public Instant getEstimatedArrival() {
        return scheduledArrival.plus(Duration.ofMinutes(delayMinutes));
    }

    public Long getId() {
        return id;
    }

    public String getFlightNumber() {
        return flightNumber;
    }

    public Airport getDepartureAirport() {
        return departureAirport;
    }

    public Airport getArrivalAirport() {
        return arrivalAirport;
    }

    public Instant getScheduledDeparture() {
        return scheduledDeparture;
    }

    public Instant getScheduledArrival() {
        return scheduledArrival;
    }

    public Aircraft getAircraft() {
        return aircraft;
    }

    public Pilot getCaptain() {
        return captain;
    }

    public Pilot getFirstOfficer() {
        return firstOfficer;
    }

    public int getDelayMinutes() {
        return delayMinutes;
    }

    public FlightStatus getStatus() {
        return status;
    }
}
