package com.planit.aircrafttype;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AircraftTypeRepository extends JpaRepository<AircraftType, Long> {

    boolean existsByManufacturerIgnoreCaseAndNameIgnoreCase(String manufacturer, String name);

    boolean existsByManufacturerIgnoreCaseAndNameIgnoreCaseAndIdNot(String manufacturer, String name, Long id);
}
