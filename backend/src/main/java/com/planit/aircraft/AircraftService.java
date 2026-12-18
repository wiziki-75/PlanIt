package com.planit.aircraft;

import java.time.Instant;
import java.util.List;
import java.util.Set;

import com.planit.aircrafttype.AircraftTypeService;
import com.planit.common.ConflictException;
import com.planit.common.ResourceNotFoundException;
import com.planit.maintenance.MaintenanceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class AircraftService {

    private final AircraftRepository repository;
    private final AircraftTypeService aircraftTypeService;
    private final MaintenanceRepository maintenanceRepository;

    public AircraftService(AircraftRepository repository, AircraftTypeService aircraftTypeService,
                           MaintenanceRepository maintenanceRepository) {
        this.repository = repository;
        this.aircraftTypeService = aircraftTypeService;
        this.maintenanceRepository = maintenanceRepository;
    }

    public List<AircraftDto> findAll(Boolean active) {
        List<Aircraft> fleet = active == null ? repository.findAllByOrderByRegistrationAsc()
                : repository.findByActiveOrderByRegistrationAsc(active);
        Set<Long> inMaintenance = maintenanceRepository.findAircraftIdsInMaintenanceAt(Instant.now());
        return fleet.stream().map(aircraft -> AircraftDto.from(aircraft, inMaintenance.contains(aircraft.getId())))
                .toList();
    }

    public AircraftDto findById(Long id) {
        return toDto(repository.findWithTypeById(id).orElseThrow(() -> notFound(id)));
    }

    public Aircraft getEntity(Long id) {
        return repository.findById(id).orElseThrow(() -> notFound(id));
    }

    @Transactional
    public AircraftDto create(AircraftRequest request) {
        if (repository.existsByRegistrationIgnoreCase(request.registration())) {
            throw duplicate(request);
        }
        Aircraft aircraft = new Aircraft(aircraftTypeService.getEntity(request.aircraftTypeId()),
                request.registration().toUpperCase(), request.inServiceDate(), request.flightHours(),
                request.active());
        return toDto(repository.save(aircraft));
    }

    @Transactional
    public AircraftDto update(Long id, AircraftRequest request) {
        Aircraft aircraft = getEntity(id);
        if (repository.existsByRegistrationIgnoreCaseAndIdNot(request.registration(), id)) {
            throw duplicate(request);
        }
        aircraft.update(aircraftTypeService.getEntity(request.aircraftTypeId()),
                request.registration().toUpperCase(), request.inServiceDate(), request.flightHours(),
                request.active());
        return toDto(aircraft);
    }

    /** Refusé par la base (409) si l'avion a des vols ou des maintenances : le désactiver plutôt. */
    @Transactional
    public void delete(Long id) {
        repository.delete(getEntity(id));
        repository.flush();
    }

    private AircraftDto toDto(Aircraft aircraft) {
        boolean inMaintenance = maintenanceRepository.findAircraftIdsInMaintenanceAt(Instant.now())
                .contains(aircraft.getId());
        return AircraftDto.from(aircraft, inMaintenance);
    }

    private static ResourceNotFoundException notFound(Long id) {
        return new ResourceNotFoundException("Aircraft", id);
    }

    private static ConflictException duplicate(AircraftRequest request) {
        return new ConflictException("An aircraft with registration %s already exists"
                .formatted(request.registration()));
    }
}
