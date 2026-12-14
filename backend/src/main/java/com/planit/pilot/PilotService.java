package com.planit.pilot;

import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import com.planit.aircrafttype.AircraftType;
import com.planit.aircrafttype.AircraftTypeRepository;
import com.planit.common.BusinessRuleException;
import com.planit.common.ConflictException;
import com.planit.common.ResourceNotFoundException;
import com.planit.user.User;
import com.planit.user.UserRole;
import com.planit.user.UserService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class PilotService {

    private static final Comparator<PilotDto> BY_NAME =
            Comparator.comparing(PilotDto::lastName).thenComparing(PilotDto::firstName);

    private final PilotRepository repository;
    private final UserService userService;
    private final AircraftTypeRepository aircraftTypeRepository;

    public PilotService(PilotRepository repository, UserService userService,
                        AircraftTypeRepository aircraftTypeRepository) {
        this.repository = repository;
        this.userService = userService;
        this.aircraftTypeRepository = aircraftTypeRepository;
    }

    public List<PilotDto> findAll(PilotRank rank, Long aircraftTypeId) {
        List<Pilot> pilots = rank == null ? repository.findAllBy() : repository.findByRank(rank);
        return pilots.stream()
                .filter(pilot -> aircraftTypeId == null || pilot.getQualifications().stream()
                        .anyMatch(type -> type.getId().equals(aircraftTypeId)))
                .map(PilotDto::from)
                .sorted(BY_NAME)
                .toList();
    }

    public PilotDto findById(Long id) {
        return PilotDto.from(repository.findWithDetailsById(id).orElseThrow(() -> notFound(id)));
    }

    public Pilot getEntity(Long id) {
        return repository.findById(id).orElseThrow(() -> notFound(id));
    }

    @Transactional
    public PilotDto create(PilotRequest request) {
        User user = userService.getEntity(request.userId());
        if (user.getRole() != UserRole.PILOT) {
            throw new BusinessRuleException("User %d must have the PILOT role to get a pilot profile"
                    .formatted(user.getId()));
        }
        if (repository.existsByUserId(user.getId())) {
            throw new ConflictException("User %d already has a pilot profile".formatted(user.getId()));
        }
        if (repository.existsByLicenseNumberIgnoreCase(request.licenseNumber())) {
            throw duplicateLicense(request);
        }
        Pilot pilot = new Pilot(user, request.licenseNumber(), request.birthDate(), request.rank(),
                request.medicalExpiryDate(), request.flightHours(), resolveQualifications(request.qualificationIds()));
        return PilotDto.from(repository.save(pilot));
    }

    @Transactional
    public PilotDto update(Long id, PilotRequest request) {
        Pilot pilot = getEntity(id);
        if (repository.existsByLicenseNumberIgnoreCaseAndIdNot(request.licenseNumber(), id)) {
            throw duplicateLicense(request);
        }
        pilot.update(request.licenseNumber(), request.birthDate(), request.rank(), request.medicalExpiryDate(),
                request.flightHours(), resolveQualifications(request.qualificationIds()));
        return PilotDto.from(pilot);
    }

    /** Refusé par la base (409) si le pilote est encore affecté à des vols. Ses demandes sont supprimées. */
    @Transactional
    public void delete(Long id) {
        repository.delete(getEntity(id));
        repository.flush();
    }

    private Set<AircraftType> resolveQualifications(Set<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return Set.of();
        }
        Set<AircraftType> types = new HashSet<>(aircraftTypeRepository.findAllById(ids));
        if (types.size() != ids.size()) {
            Long missing = ids.stream()
                    .filter(id -> types.stream().noneMatch(type -> type.getId().equals(id)))
                    .findFirst().orElseThrow();
            throw new ResourceNotFoundException("Aircraft type", missing);
        }
        return types;
    }

    private static ResourceNotFoundException notFound(Long id) {
        return new ResourceNotFoundException("Pilot", id);
    }

    private static ConflictException duplicateLicense(PilotRequest request) {
        return new ConflictException("A pilot with license number %s already exists"
                .formatted(request.licenseNumber()));
    }
}
