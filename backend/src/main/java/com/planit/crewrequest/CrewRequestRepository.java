package com.planit.crewrequest;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CrewRequestRepository extends JpaRepository<CrewRequest, Long>, JpaSpecificationExecutor<CrewRequest> {

    @Override
    @EntityGraph(attributePaths = {"pilot", "pilot.user", "flight"})
    List<CrewRequest> findAll(Specification<CrewRequest> spec, Sort sort);

    @EntityGraph(attributePaths = {"pilot", "pilot.user", "flight"})
    Optional<CrewRequest> findWithDetailsById(Long id);

    /** Vrai si le pilote a une absence approuvée qui chevauche [from, to] (dates incluses). */
    @Query("""
            select count(r) > 0 from CrewRequest r
            where r.pilot.id = :pilotId
              and r.status = com.planit.crewrequest.CrewRequestStatus.APPROVED
              and r.type in :types
              and r.startDate <= :to and r.endDate >= :from
            """)
    boolean existsApprovedOverlapping(@Param("pilotId") Long pilotId, @Param("from") LocalDate from,
                                      @Param("to") LocalDate to, @Param("types") Collection<CrewRequestType> types);
}
