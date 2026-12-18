package com.planit.pilot;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;

import com.planit.aircrafttype.AircraftType;
import com.planit.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.OneToOne;

/** Profil pilote d'un utilisateur : l'identité (nom, e-mail) est portée par {@link User}. */
@Entity
public class Pilot {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", unique = true)
    private User user;

    @Column(name = "license_number", nullable = false, unique = true)
    private String licenseNumber;

    @Column(name = "birth_date")
    private LocalDate birthDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PilotRank rank;

    @Column(name = "medical_expiry_date")
    private LocalDate medicalExpiryDate;

    @Column(name = "flight_hours", nullable = false)
    private BigDecimal flightHours;

    /** Faux quand le pilote est désactivé : il ne peut plus être affecté à un vol. */
    @Column(nullable = false)
    private boolean active = true;

    @ManyToMany
    @JoinTable(name = "pilot_qualification",
            joinColumns = @JoinColumn(name = "pilot_id"),
            inverseJoinColumns = @JoinColumn(name = "aircraft_type_id"))
    private Set<AircraftType> qualifications = new HashSet<>();

    protected Pilot() {
    }

    public Pilot(User user, String licenseNumber, LocalDate birthDate, PilotRank rank, LocalDate medicalExpiryDate,
                 BigDecimal flightHours, Set<AircraftType> qualifications) {
        this.user = user;
        update(licenseNumber, birthDate, rank, medicalExpiryDate, flightHours, qualifications);
    }

    public void update(String licenseNumber, LocalDate birthDate, PilotRank rank, LocalDate medicalExpiryDate,
                       BigDecimal flightHours, Set<AircraftType> qualifications) {
        this.licenseNumber = licenseNumber;
        this.birthDate = birthDate;
        this.rank = rank;
        this.medicalExpiryDate = medicalExpiryDate;
        this.flightHours = flightHours;
        this.qualifications.clear();
        this.qualifications.addAll(qualifications);
    }

    public void changeActive(boolean active) {
        this.active = active;
    }

    /** Le certificat médical est-il valide à cette date ? */
    public boolean isMedicallyFitOn(LocalDate date) {
        return medicalExpiryDate != null && !medicalExpiryDate.isBefore(date);
    }

    public boolean isQualifiedOn(AircraftType type) {
        return qualifications.stream().anyMatch(q -> q.getId().equals(type.getId()));
    }

    public String getFullName() {
        return user.getFullName();
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public String getLicenseNumber() {
        return licenseNumber;
    }

    public LocalDate getBirthDate() {
        return birthDate;
    }

    public PilotRank getRank() {
        return rank;
    }

    public LocalDate getMedicalExpiryDate() {
        return medicalExpiryDate;
    }

    public BigDecimal getFlightHours() {
        return flightHours;
    }

    public boolean isActive() {
        return active;
    }

    public Set<AircraftType> getQualifications() {
        return qualifications;
    }
}
