package com.planit.maintenance;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MaintenanceRepository extends JpaRepository<Maintenance, Long>, JpaSpecificationExecutor<Maintenance> {

    @Override
    @EntityGraph(attributePaths = {"aircraft", "aircraft.aircraftType"})
    List<Maintenance> findAll(Specification<Maintenance> spec, Sort sort);

    @EntityGraph(attributePaths = {"aircraft", "aircraft.aircraftType"})
    Optional<Maintenance> findWithAircraftById(Long id);

    /** Avions immobilisés à l'instant donné : maintenance en cours, ou planifiée sur ce créneau. */
    @Query("""
            select distinct m.aircraft.id from Maintenance m
            where m.status = com.planit.maintenance.MaintenanceStatus.IN_PROGRESS
               or (m.status = com.planit.maintenance.MaintenanceStatus.PLANNED
                   and m.startAt <= :at and m.endAt > :at)
            """)
    Set<Long> findAircraftIdsInMaintenanceAt(@Param("at") Instant at);

    /** Vrai si l'avion a une maintenance (dans l'un des statuts donnés) qui chevauche [start, end[. */
    @Query("""
            select count(m) > 0 from Maintenance m
            where m.aircraft.id = :aircraftId
              and m.id <> :excludedId
              and m.status in :statuses
              and m.startAt < :end and m.endAt > :start
            """)
    boolean existsOverlapping(@Param("aircraftId") Long aircraftId, @Param("start") Instant start,
                              @Param("end") Instant end, @Param("statuses") Collection<MaintenanceStatus> statuses,
                              @Param("excludedId") Long excludedId);
}
