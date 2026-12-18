package com.planit.maintenance;

import java.time.Instant;
import java.util.List;

import com.planit.aircraft.Aircraft;
import com.planit.aircraft.AircraftService;
import com.planit.common.BusinessRuleException;
import com.planit.common.ConflictException;
import com.planit.common.ResourceNotFoundException;
import com.planit.flight.FlightRepository;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class MaintenanceService {

    /** Identifiant qu'aucune ligne ne porte : « n'exclure aucune maintenance » dans les contrôles de chevauchement. */
    private static final long NO_ID = -1L;

    private final MaintenanceRepository repository;
    private final AircraftService aircraftService;
    private final FlightRepository flightRepository;

    public MaintenanceService(MaintenanceRepository repository, AircraftService aircraftService,
                              FlightRepository flightRepository) {
        this.repository = repository;
        this.aircraftService = aircraftService;
        this.flightRepository = flightRepository;
    }

    public List<MaintenanceDto> findAll(Long aircraftId, MaintenanceStatus status, Instant from, Instant to) {
        Specification<Maintenance> spec = (root, query, cb) -> cb.conjunction();
        if (aircraftId != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("aircraft").get("id"), aircraftId));
        }
        if (status != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("status"), status));
        }
        if (from != null) {
            spec = spec.and((root, query, cb) -> cb.greaterThan(root.<Instant>get("endAt"), from));
        }
        if (to != null) {
            spec = spec.and((root, query, cb) -> cb.lessThan(root.<Instant>get("startAt"), to));
        }
        return repository.findAll(spec, Sort.by("startAt")).stream().map(MaintenanceDto::from).toList();
    }

    public MaintenanceDto findById(Long id) {
        return MaintenanceDto.from(repository.findWithAircraftById(id).orElseThrow(() -> notFound(id)));
    }

    @Transactional
    public MaintenanceDto create(MaintenanceRequest request) {
        Aircraft aircraft = aircraftService.getEntity(request.aircraftId());
        MaintenanceStatus status = request.status() == null ? MaintenanceStatus.PLANNED : request.status();
        checkSchedule(aircraft, request.startAt(), request.endAt(), status, NO_ID);
        Maintenance maintenance = new Maintenance(aircraft, request.startAt(), request.endAt(), request.type(),
                status, request.description(), request.comment());
        return MaintenanceDto.from(repository.save(maintenance));
    }

    @Transactional
    public MaintenanceDto update(Long id, MaintenanceRequest request) {
        Maintenance maintenance = getEntity(id);
        Aircraft aircraft = aircraftService.getEntity(request.aircraftId());
        MaintenanceStatus status = request.status() == null ? maintenance.getStatus() : request.status();
        checkSchedule(aircraft, request.startAt(), request.endAt(), status, id);
        maintenance.update(aircraft, request.startAt(), request.endAt(), request.type(), status,
                request.description(), request.comment());
        return MaintenanceDto.from(maintenance);
    }

    @Transactional
    public MaintenanceDto changeStatus(Long id, MaintenanceStatusUpdate update) {
        Maintenance maintenance = getEntity(id);
        checkSchedule(maintenance.getAircraft(), maintenance.getStartAt(), maintenance.getEndAt(),
                update.status(), id);
        maintenance.changeStatus(update.status(), update.comment());
        return MaintenanceDto.from(maintenance);
    }

    @Transactional
    public void delete(Long id) {
        repository.delete(getEntity(id));
    }

    /**
     * Une maintenance qui immobilise l'avion ne doit chevaucher ni une autre maintenance active du même avion,
     * ni un vol (non annulé) affecté à cet avion.
     */
    private void checkSchedule(Aircraft aircraft, Instant start, Instant end, MaintenanceStatus status,
                               long excludedId) {
        if (!end.isAfter(start)) {
            throw new BusinessRuleException("The maintenance must end after it starts");
        }
        if (!MaintenanceStatus.BLOCKING.contains(status)) {
            return;
        }
        if (repository.existsOverlapping(aircraft.getId(), start, end, MaintenanceStatus.BLOCKING, excludedId)) {
            throw new ConflictException("Aircraft %s already has a maintenance during this period"
                    .formatted(aircraft.getRegistration()));
        }
        if (flightRepository.existsAircraftOverlap(aircraft.getId(), start, end, NO_ID)) {
            throw new ConflictException("Aircraft %s is assigned to a flight during this period"
                    .formatted(aircraft.getRegistration()));
        }
    }

    private Maintenance getEntity(Long id) {
        return repository.findById(id).orElseThrow(() -> notFound(id));
    }

    private static ResourceNotFoundException notFound(Long id) {
        return new ResourceNotFoundException("Maintenance", id);
    }
}
