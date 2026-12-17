package com.planit.crewrequest;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.stream.Collectors;

import com.planit.common.BusinessRuleException;
import com.planit.common.ConflictException;
import com.planit.common.ResourceNotFoundException;
import com.planit.flight.Flight;
import com.planit.flight.FlightRepository;
import com.planit.pilot.Pilot;
import com.planit.pilot.PilotService;
import com.planit.security.CurrentUser;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class CrewRequestService {

    private final CrewRequestRepository repository;
    private final PilotService pilotService;
    private final FlightRepository flightRepository;
    private final CurrentUser currentUser;

    public CrewRequestService(CrewRequestRepository repository, PilotService pilotService,
                              FlightRepository flightRepository, CurrentUser currentUser) {
        this.repository = repository;
        this.pilotService = pilotService;
        this.flightRepository = flightRepository;
        this.currentUser = currentUser;
    }

    /** Un pilote ne voit que ses propres demandes, quel que soit le filtre pilotId. */
    public List<CrewRequestDto> findAll(Long pilotId, Long flightId, CrewRequestType type, CrewRequestStatus status) {
        if (currentUser.isPilotOnly()) {
            pilotId = currentUser.requirePilot().getId();
        }
        Long filteredPilotId = pilotId;
        Specification<CrewRequest> spec = (root, query, cb) -> cb.conjunction();
        if (pilotId != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("pilot").get("id"), filteredPilotId));
        }
        if (flightId != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("flight").get("id"), flightId));
        }
        if (type != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("type"), type));
        }
        if (status != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("status"), status));
        }
        return repository.findAll(spec, Sort.by(Sort.Direction.DESC, "createdAt")).stream()
                .map(CrewRequestDto::from).toList();
    }

    public CrewRequestDto findById(Long id) {
        CrewRequest request = repository.findWithDetailsById(id).orElseThrow(() -> notFound(id));
        checkOwnership(request.getPilot());
        return CrewRequestDto.from(request);
    }

    @Transactional
    public CrewRequestDto create(CrewRequestInput input) {
        Pilot pilot = pilotService.getEntity(input.pilotId());
        checkOwnership(pilot);
        Resolved resolved = resolve(pilot, input);
        CrewRequest request = new CrewRequest(pilot, resolved.flight(), input.type(), resolved.startDate(),
                resolved.endDate(), input.message());
        return CrewRequestDto.from(repository.save(request));
    }

    @Transactional
    public CrewRequestDto update(Long id, CrewRequestInput input) {
        CrewRequest request = getEntity(id);
        checkOwnership(request.getPilot());
        requirePending(request);
        Resolved resolved = resolve(request.getPilot(), input);
        request.update(resolved.flight(), input.type(), resolved.startDate(), resolved.endDate(), input.message());
        return CrewRequestDto.from(request);
    }

    /**
     * Approuve une demande en attente. Une absence n'est approuvée que si le pilote n'est affecté
     * à aucun vol sur la période : le planificateur doit d'abord le remplacer.
     */
    @Transactional
    public CrewRequestDto approve(Long id) {
        CrewRequest request = getEntity(id);
        requirePending(request);
        if (request.getType().isAbsence()) {
            List<Flight> flights = flightRepository.findPilotFlightsOverlapping(request.getPilot().getId(),
                    request.getStartDate().atStartOfDay(ZoneOffset.UTC).toInstant(),
                    request.getEndDate().plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant());
            if (!flights.isEmpty()) {
                throw new ConflictException("The pilot is assigned to flights during this period: "
                        + flights.stream().map(Flight::getFlightNumber).collect(Collectors.joining(", ")));
            }
        }
        request.changeStatus(CrewRequestStatus.APPROVED);
        return CrewRequestDto.from(request);
    }

    @Transactional
    public CrewRequestDto reject(Long id) {
        return decide(id, CrewRequestStatus.REJECTED);
    }

    @Transactional
    public CrewRequestDto cancel(Long id) {
        checkOwnership(getEntity(id).getPilot());
        return decide(id, CrewRequestStatus.CANCELLED);
    }

    @Transactional
    public void delete(Long id) {
        repository.delete(getEntity(id));
    }

    private CrewRequestDto decide(Long id, CrewRequestStatus status) {
        CrewRequest request = getEntity(id);
        requirePending(request);
        request.changeStatus(status);
        return CrewRequestDto.from(request);
    }

    private Resolved resolve(Pilot pilot, CrewRequestInput input) {
        if (input.type().isAbsence()) {
            if (input.startDate() == null || input.endDate() == null) {
                throw new BusinessRuleException("startDate and endDate are required for a %s request"
                        .formatted(input.type()));
            }
            if (input.endDate().isBefore(input.startDate())) {
                throw new BusinessRuleException("endDate must not be before startDate");
            }
            Flight flight = input.flightId() == null ? null : getFlight(input.flightId());
            return new Resolved(flight, input.startDate(), input.endDate());
        }

        if (input.flightId() == null) {
            throw new BusinessRuleException("flightId is required for a %s request".formatted(input.type()));
        }
        Flight flight = getFlight(input.flightId());
        boolean onCrew = flight.isCrewMember(pilot);
        switch (input.type()) {
            case FLIGHT_WITHDRAWAL -> {
                if (!onCrew) {
                    throw new BusinessRuleException("The pilot is not on the crew of flight " + flight.getFlightNumber());
                }
            }
            case FLIGHT_ISSUE -> {
                // Un pilote ne signale un problème que sur un vol où il est dans l'équipage.
                if (!onCrew) {
                    throw new BusinessRuleException("The pilot is not on the crew of flight " + flight.getFlightNumber());
                }
                if (input.message() == null || input.message().isBlank()) {
                    throw new BusinessRuleException("A message describing the issue is required");
                }
            }
            case FLIGHT_ASSIGNMENT -> {
                if (onCrew) {
                    throw new BusinessRuleException("The pilot is already on the crew of flight "
                            + flight.getFlightNumber());
                }
                // Seulement un vol ouvert (GET /api/flights/open) : un pilote ne peut pas viser n'importe quel vol.
                if (!flight.hasSeatFor(pilot, Instant.now())) {
                    throw new BusinessRuleException("Flight %s has no free crew seat for this pilot"
                            .formatted(flight.getFlightNumber()));
                }
            }
            default -> throw new IllegalStateException("Unexpected request type " + input.type());
        }
        LocalDate departureDate = LocalDate.ofInstant(flight.getScheduledDeparture(),
                flight.getDepartureAirport().getZoneId());
        LocalDate arrivalDate = LocalDate.ofInstant(flight.getScheduledArrival(),
                flight.getArrivalAirport().getZoneId());
        LocalDate start = input.startDate() == null ? departureDate : input.startDate();
        LocalDate end = input.endDate() == null ? arrivalDate : input.endDate();
        if (end.isBefore(start)) {
            throw new BusinessRuleException("endDate must not be before startDate");
        }
        return new Resolved(flight, start, end);
    }

    /** Un pilote (sans rôle de planification) n'agit que sur ses propres demandes. */
    private void checkOwnership(Pilot pilot) {
        if (currentUser.isPilotOnly() && !currentUser.requirePilot().getId().equals(pilot.getId())) {
            throw new AccessDeniedException("A pilot can only access their own requests");
        }
    }

    private static void requirePending(CrewRequest request) {
        if (request.getStatus() != CrewRequestStatus.PENDING) {
            throw new ConflictException("Request %d is %s: only a PENDING request can be changed"
                    .formatted(request.getId(), request.getStatus()));
        }
    }

    private Flight getFlight(Long id) {
        return flightRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Flight", id));
    }

    private CrewRequest getEntity(Long id) {
        return repository.findById(id).orElseThrow(() -> notFound(id));
    }

    private static ResourceNotFoundException notFound(Long id) {
        return new ResourceNotFoundException("Crew request", id);
    }

    private record Resolved(Flight flight, LocalDate startDate, LocalDate endDate) {
    }
}
