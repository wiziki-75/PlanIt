package com.planit.user;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

public interface UserRepository extends JpaRepository<User, Long> {

    List<User> findByRole(UserRole role, Sort sort);

    Optional<User> findByEmailIgnoreCase(String email);

    Optional<User> findByKeycloakId(String keycloakId);

    /**
     * Relie l'utilisateur à son compte Keycloak, s'il ne l'est pas encore.
     * Dans sa propre transaction : le lien est enregistré même pendant une simple lecture.
     */
    @Modifying
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    @Query("update User u set u.keycloakId = :keycloakId where u.id = :id and u.keycloakId is null")
    int linkKeycloakAccount(@Param("id") Long id, @Param("keycloakId") String keycloakId);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCaseAndIdNot(String email, Long id);
}