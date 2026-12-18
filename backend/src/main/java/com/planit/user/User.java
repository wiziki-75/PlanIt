package com.planit.user;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "app_user")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "last_name", nullable = false)
    private String lastName;

    @Column(name = "first_name", nullable = false)
    private String firstName;

    @Column(nullable = false, unique = true)
    private String email;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private UserRole role;

    /**
     * Identifiant du compte Keycloak (claim « sub »), renseigné à la première connexion.
     * Écrit uniquement par {@link UserRepository#linkKeycloakAccount} : jamais écrasé par une mise à jour.
     */
    @Column(name = "keycloak_id", unique = true, insertable = false, updatable = false)
    private String keycloakId;

    /** Faux : compte désactivé, gardé en base avec son historique mais sans accès à PlanIt. */
    @Column(nullable = false)
    private boolean active = true;

    protected User() {
    }

    public User(String lastName, String firstName, String email, UserRole role) {
        this.lastName = lastName;
        this.firstName = firstName;
        this.email = email;
        this.role = role;
    }

    public void update(String lastName, String firstName, String email, UserRole role) {
        this.lastName = lastName;
        this.firstName = firstName;
        this.email = email;
        this.role = role;
    }

    public void deactivate() {
        this.active = false;
    }

    public void reactivate() {
        this.active = true;
    }

    public String getFullName() {
        return firstName + " " + lastName;
    }

    public Long getId() {
        return id;
    }

    public String getLastName() {
        return lastName;
    }

    public String getFirstName() {
        return firstName;
    }

    public String getEmail() {
        return email;
    }

    public UserRole getRole() {
        return role;
    }

    public String getKeycloakId() {
        return keycloakId;
    }

    public boolean isActive() {
        return active;
    }
}