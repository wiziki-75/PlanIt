package com.planit.maintenance;

import java.time.Instant;

import com.planit.aircraft.Aircraft;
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
public class Maintenance {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "aircraft_id")
    private Aircraft aircraft;

    @Column(name = "start_at", nullable = false)
    private Instant startAt;

    @Column(name = "end_at", nullable = false)
    private Instant endAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private MaintenanceType type;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private MaintenanceStatus status;

    @Column(nullable = false)
    private String description;

    private String comment;

    protected Maintenance() {
    }

    public Maintenance(Aircraft aircraft, Instant startAt, Instant endAt, MaintenanceType type,
                       MaintenanceStatus status, String description, String comment) {
        update(aircraft, startAt, endAt, type, status, description, comment);
    }

    public void update(Aircraft aircraft, Instant startAt, Instant endAt, MaintenanceType type,
                       MaintenanceStatus status, String description, String comment) {
        this.aircraft = aircraft;
        this.startAt = startAt;
        this.endAt = endAt;
        this.type = type;
        this.status = status;
        this.description = description;
        this.comment = comment;
    }

    public void changeStatus(MaintenanceStatus status, String comment) {
        this.status = status;
        if (comment != null) {
            this.comment = comment;
        }
    }

    public Long getId() {
        return id;
    }

    public Aircraft getAircraft() {
        return aircraft;
    }

    public Instant getStartAt() {
        return startAt;
    }

    public Instant getEndAt() {
        return endAt;
    }

    public MaintenanceType getType() {
        return type;
    }

    public MaintenanceStatus getStatus() {
        return status;
    }

    public String getDescription() {
        return description;
    }

    public String getComment() {
        return comment;
    }
}
