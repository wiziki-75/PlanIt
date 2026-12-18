package com.planit.crewrequest;

import java.time.Instant;
import java.time.LocalDate;

import com.planit.flight.Flight;
import com.planit.pilot.Pilot;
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
import jakarta.persistence.Table;

/** Demande envoyée par un pilote (congé, indisponibilité, affectation ou retrait d'un vol). */
@Entity
@Table(name = "crew_request")
public class CrewRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "pilot_id")
    private Pilot pilot;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "flight_id")
    private Flight flight;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private CrewRequestType type;

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    private String message;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private CrewRequestStatus status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected CrewRequest() {
    }

    public CrewRequest(Pilot pilot, Flight flight, CrewRequestType type, LocalDate startDate, LocalDate endDate,
                       String message) {
        this.pilot = pilot;
        this.status = CrewRequestStatus.PENDING;
        this.createdAt = Instant.now();
        update(flight, type, startDate, endDate, message);
    }

    public void update(Flight flight, CrewRequestType type, LocalDate startDate, LocalDate endDate, String message) {
        this.flight = flight;
        this.type = type;
        this.startDate = startDate;
        this.endDate = endDate;
        this.message = message;
    }

    public void changeStatus(CrewRequestStatus status) {
        this.status = status;
    }

    public Long getId() {
        return id;
    }

    public Pilot getPilot() {
        return pilot;
    }

    public Flight getFlight() {
        return flight;
    }

    public CrewRequestType getType() {
        return type;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public LocalDate getEndDate() {
        return endDate;
    }

    public String getMessage() {
        return message;
    }

    public CrewRequestStatus getStatus() {
        return status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
