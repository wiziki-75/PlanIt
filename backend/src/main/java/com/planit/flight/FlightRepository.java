package com.planit.flight;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FlightRepository extends JpaRepository<Flight, Long> {

    @EntityGraph(attributePaths = {"departureAirport", "arrivalAirport", "aircraft", "captain", "firstOfficer"})
    List<Flight> findAllByOrderByScheduledDepartureAsc();

    @EntityGraph(attributePaths = {"departureAirport", "arrivalAirport", "aircraft", "captain", "firstOfficer"})
    Optional<Flight> findWithDetailsById(Long id);
}
