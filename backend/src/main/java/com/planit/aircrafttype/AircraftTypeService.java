package com.planit.aircrafttype;

import java.util.List;

import com.planit.common.ConflictException;
import com.planit.common.ResourceNotFoundException;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class AircraftTypeService {

    private final AircraftTypeRepository repository;

    public AircraftTypeService(AircraftTypeRepository repository) {
        this.repository = repository;
    }

    public List<AircraftTypeDto> findAll() {
        return repository.findAll(Sort.by("manufacturer", "name")).stream().map(AircraftTypeDto::from).toList();
    }

    public AircraftTypeDto findById(Long id) {
        return AircraftTypeDto.from(getEntity(id));
    }

    public AircraftType getEntity(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Aircraft type", id));
    }

    @Transactional
    public AircraftTypeDto create(AircraftTypeRequest request) {
        if (repository.existsByManufacturerIgnoreCaseAndNameIgnoreCase(request.manufacturer(), request.name())) {
            throw duplicate(request);
        }
        AircraftType type = new AircraftType(request.name(), request.manufacturer(), request.seatCount(),
                request.hourlyFuelConsumption(), request.rangeKm());
        return AircraftTypeDto.from(repository.save(type));
    }

    @Transactional
    public AircraftTypeDto update(Long id, AircraftTypeRequest request) {
        AircraftType type = getEntity(id);
        if (repository.existsByManufacturerIgnoreCaseAndNameIgnoreCaseAndIdNot(
                request.manufacturer(), request.name(), id)) {
            throw duplicate(request);
        }
        type.update(request.name(), request.manufacturer(), request.seatCount(),
                request.hourlyFuelConsumption(), request.rangeKm());
        return AircraftTypeDto.from(type);
    }

    /** Refusé par la base (409) si des avions utilisent encore ce type. */
    @Transactional
    public void delete(Long id) {
        repository.delete(getEntity(id));
        repository.flush();
    }

    private static ConflictException duplicate(AircraftTypeRequest request) {
        return new ConflictException("Aircraft type %s %s already exists"
                .formatted(request.manufacturer(), request.name()));
    }
}
