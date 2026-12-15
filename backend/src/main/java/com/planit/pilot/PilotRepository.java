package com.planit.pilot;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PilotRepository extends JpaRepository<Pilot, Long> {

    @EntityGraph(attributePaths = {"user", "qualifications"})
    List<Pilot> findAllBy();

    @EntityGraph(attributePaths = {"user", "qualifications"})
    List<Pilot> findByRank(PilotRank rank);

    @EntityGraph(attributePaths = {"user", "qualifications"})
    List<Pilot> findByActive(boolean active);

    @EntityGraph(attributePaths = {"user", "qualifications"})
    List<Pilot> findByRankAndActive(PilotRank rank, boolean active);

    @EntityGraph(attributePaths = {"user", "qualifications"})
    Optional<Pilot> findWithDetailsById(Long id);

    Optional<Pilot> findByUserId(Long userId);

    boolean existsByUserId(Long userId);

    boolean existsByLicenseNumberIgnoreCase(String licenseNumber);

    boolean existsByLicenseNumberIgnoreCaseAndIdNot(String licenseNumber, Long id);
}
