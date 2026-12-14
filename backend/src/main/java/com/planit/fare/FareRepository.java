package com.planit.fare;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FareRepository extends JpaRepository<Fare, Long> {

    @EntityGraph(attributePaths = "flight")
    @Query("select f from Fare f order by f.flight.scheduledDeparture, f.flight.id, f.cabinClass")
    List<Fare> findAllOrdered();

    @EntityGraph(attributePaths = "flight")
    List<Fare> findByFlightIdOrderByCabinClass(Long flightId);

    @EntityGraph(attributePaths = "flight")
    Optional<Fare> findWithFlightById(Long id);

    boolean existsByFlightIdAndCabinClass(Long flightId, CabinClass cabinClass);

    boolean existsByFlightIdAndCabinClassAndIdNot(Long flightId, CabinClass cabinClass, Long id);

    /** Places vendues sur le vol, toutes classes confondues, sans compter le tarif exclu. */
    @Query("select coalesce(sum(f.seatsSold), 0) from Fare f where f.flight.id = :flightId and f.id <> :excludedId")
    long sumSeatsSold(@Param("flightId") Long flightId, @Param("excludedId") Long excludedId);
}
