package com.planit.aircraft;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AircraftRepository extends JpaRepository<Aircraft, Long> {

    @EntityGraph(attributePaths = "aircraftType")
    List<Aircraft> findAllByOrderByRegistrationAsc();

    @EntityGraph(attributePaths = "aircraftType")
    List<Aircraft> findByActiveOrderByRegistrationAsc(boolean active);

    @EntityGraph(attributePaths = "aircraftType")
    Optional<Aircraft> findWithTypeById(Long id);

    boolean existsByRegistrationIgnoreCase(String registration);

    boolean existsByRegistrationIgnoreCaseAndIdNot(String registration, Long id);
}
