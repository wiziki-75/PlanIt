package com.planit.flight;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FlightRepository extends JpaRepository<Flight, Long>, JpaSpecificationExecutor<Flight> {

    @Override
    @EntityGraph(attributePaths = {"departureAirport", "arrivalAirport", "aircraft", "aircraft.aircraftType",
            "captain", "captain.user", "firstOfficer", "firstOfficer.user"})
    List<Flight> findAll(Specification<Flight> spec, Sort sort);

    @EntityGraph(attributePaths = {"departureAirport", "arrivalAirport", "aircraft", "aircraft.aircraftType",
            "captain", "captain.user", "firstOfficer", "firstOfficer.user"})
    Optional<Flight> findWithDetailsById(Long id);

    boolean existsByFlightNumberAndScheduledDepartureAndIdNot(String flightNumber, Instant scheduledDeparture,
                                                              Long id);

    /** Vrai si l'avion est affecté à un autre vol non annulé qui chevauche [start, end[. */
    @Query("""
            select count(f) > 0 from Flight f
            where f.aircraft.id = :aircraftId
              and f.id <> :excludedId
              and f.status <> com.planit.flight.FlightStatus.CANCELLED
              and f.scheduledDeparture < :end and f.scheduledArrival > :start
            """)
    boolean existsAircraftOverlap(@Param("aircraftId") Long aircraftId, @Param("start") Instant start,
                                  @Param("end") Instant end, @Param("excludedId") Long excludedId);

    /** Vols non annulés (hors vol exclu) du pilote, comme commandant ou copilote, qui chevauchent [start, end[. */
    @Query("""
            select f from Flight f
            where (f.captain.id = :pilotId or f.firstOfficer.id = :pilotId)
              and f.id <> :excludedId
              and f.status <> com.planit.flight.FlightStatus.CANCELLED
              and f.scheduledDeparture < :end and f.scheduledArrival > :start
            order by f.scheduledDeparture
            """)
    List<Flight> findPilotFlightsOverlapping(@Param("pilotId") Long pilotId, @Param("start") Instant start,
                                             @Param("end") Instant end, @Param("excludedId") Long excludedId);

    default List<Flight> findPilotFlightsOverlapping(Long pilotId, Instant start, Instant end) {
        return findPilotFlightsOverlapping(pilotId, start, end, -1L);
    }
}
