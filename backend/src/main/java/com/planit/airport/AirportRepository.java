package com.planit.airport;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AirportRepository extends JpaRepository<Airport, Long> {

    boolean existsByIataCode(String iataCode);

    boolean existsByIataCodeAndIdNot(String iataCode, Long id);
}
