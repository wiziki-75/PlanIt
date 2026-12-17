package com.planit.flight;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import com.planit.aircraft.Aircraft;
import com.planit.aircraft.AircraftService;
import com.planit.airport.Airport;
import com.planit.airport.AirportService;
import com.planit.common.BusinessRuleException;
import com.planit.common.ConflictException;
import com.planit.common.ResourceNotFoundException;
import com.planit.crewrequest.CrewRequestRepository;
import com.planit.crewrequest.CrewRequestType;
import com.planit.fare.FareRepository;
import com.planit.maintenance.MaintenanceRepository;
import com.planit.maintenance.MaintenanceStatus;
import com.planit.pilot.Pilot;
import com.planit.pilot.PilotRank;
import com.planit.pilot.PilotService;
import com.planit.security.CurrentUser;
import jakarta.persistence.criteria.JoinType;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class FlightService {

    /** Identifiant qu'aucune ligne ne porte : « n'exclure aucun vol » dans les contrôles de chevauchement. */
    private static final long NO_ID = -1L;

    private final FlightRepository repository;
    private final AirportService airportService;
    private final AircraftService aircraftService;
    private final PilotService pilotService;
    private final MaintenanceRepository maintenanceRepository;
    private final CrewRequestRepository crewRequestRepository;
    private final FareRepository fareRepository;
    private final CurrentUser currentUser;

    public FlightService(FlightRepository repository, AirportService airportService, AircraftService aircraftService,
                         PilotService pilotService, MaintenanceRepository maintenanceRepository,
                         CrewRequestRepository crewRequestRepository, FareRepository fareRepository,
                         CurrentUser currentUser) {
        this.repository = repository;
        this.airportService = airportService;
        this.aircraftService = aircraftService;
        this.pilotService = pilotService;
        this.maintenanceRepository = maintenanceRepository;
        this.crewRequestRepository = crewRequestRepository;
        this.fareRepository = fareRepository;
        this.currentUser = currentUser;
    }

    /**
     * Un pilote ne voit que ses vols (commandant ou copilote), quel que soit le filtre pilotId.
     * Un compte pilote sans profil pilote ne vole sur aucun vol : liste vide.
     */
    public List<FlightDto> findAll(FlightStatus status, Instant from, Instant to, Long airportId, Long aircraftId,
                                   Long pilotId) {
        if (currentUser.isPilotOnly()) {
            Optional<Pilot> pilot = currentUser.pilot();
            if (pilot.isEmpty()) {
                return List.of();
            }
            pilotId = pilot.get().getId();
        }
        Long filteredPilotId = pilotId;
        Specification<Flight> spec = (root, query, cb) -> cb.conjunction();
        if (status != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("status"), status));
        }
        if (from != null) {
            spec = spec.and((root, query, cb) -> cb.greaterThanOrEqualTo(root.get("scheduledDeparture"), from));
        }
        if (to != null) {
            spec = spec.and((root, query, cb) -> cb.lessThan(root.get("scheduledDeparture"), to));
        }
        if (airportId != null) {
            spec = spec.and((root, query, cb) -> cb.or(
                    cb.equal(root.get("departureAirport").get("id"), airportId),
                    cb.equal(root.get("arrivalAirport").get("id"), airportId)));
        }
        if (aircraftId != null) {
            spec = spec.and((root, query, cb) ->
                    cb.equal(root.join("aircraft", JoinType.LEFT).get("id"), aircraftId));
        }
        if (filteredPilotId != null) {
            spec = spec.and((root, query, cb) -> cb.or(
                    cb.equal(root.join("captain", JoinType.LEFT).get("id"), filteredPilotId),
                    cb.equal(root.join("firstOfficer", JoinType.LEFT).get("id"), filteredPilotId)));
        }
        return repository.findAll(spec, Sort.by("scheduledDeparture")).stream().map(FlightDto::from).toList();
    }

    /** Le vol d'un autre pilote est introuvable pour un pilote (404) : on ne révèle pas qu'il existe. */
    public FlightDto findById(Long id) {
        Flight flight = repository.findWithDetailsById(id).orElseThrow(() -> notFound(id));
        if (currentUser.isPilotOnly()
                && currentUser.pilot().filter(flight::isCrewMember).isEmpty()) {
            throw notFound(id);
        }
        return FlightDto.from(flight);
    }

    /**
     * Vols à venir, pas encore partis, dont l'équipage est incomplet : un pilote peut demander à y être affecté.
     * Un pilote ne reçoit que ceux où il a une place possible : pas déjà dans l'équipage, et le grade
     * de commandant s'il ne reste que la place de commandant.
     */
    public List<OpenFlightDto> findOpen() {
        Instant now = Instant.now();
        List<Flight> flights = repository.findOpen(FlightStatus.NOT_DEPARTED, now);
        if (!currentUser.isPilotOnly()) {
            return flights.stream().map(OpenFlightDto::from).toList();
        }
        return currentUser.pilot()
                .map(pilot -> flights.stream().filter(f -> f.hasSeatFor(pilot, now)).map(OpenFlightDto::from).toList())
                .orElse(List.of());
    }

    @Transactional
    public FlightDto create(FlightRequest request) {
        Flight flight = new Flight(request.flightNumber(), null, null, request.scheduledDeparture(),
                request.scheduledArrival(), FlightStatus.SCHEDULED);
        apply(flight, request, NO_ID);
        return FlightDto.from(repository.save(flight));
    }

    @Transactional
    public FlightDto update(Long id, FlightRequest request) {
        Flight flight = getEntity(id);
        apply(flight, request, id);
        return FlightDto.from(flight);
    }

    @Transactional
    public FlightDto changeStatus(Long id, FlightStatusUpdate update) {
        Flight flight = getEntity(id);
        int delay = update.delayMinutes() == null ? flight.getDelayMinutes() : update.delayMinutes();
        if (flight.getStatus() == FlightStatus.CANCELLED && update.status() != FlightStatus.CANCELLED) {
            // Un vol annulé qui reprend doit à nouveau respecter toutes les règles d'affectation.
            checkResources(flight.getScheduledDeparture(), flight.getScheduledArrival(), flight.getDepartureAirport(),
                    flight.getArrivalAirport(), flight.getAircraft(), flight.getCaptain(), flight.getFirstOfficer(),
                    id);
        }
        flight.changeStatus(update.status(), delay);
        return FlightDto.from(flight);
    }

    /**
     * Change seulement l'avion du vol (ou le retire), avec les mêmes contrôles qu'une modification complète.
     * Le statut, les horaires et l'équipage restent ceux de la base : un planning affiché depuis un moment
     * ne peut pas les écraser.
     */
    @Transactional
    public FlightDto changeAircraft(Long id, FlightAircraftUpdate update) {
        Flight flight = getEntity(id);
        if (!FlightStatus.NOT_DEPARTED.contains(flight.getStatus())) {
            throw new BusinessRuleException("The aircraft of flight %s can no longer change: its status is %s"
                    .formatted(flight.getFlightNumber(), flight.getStatus()));
        }
        Aircraft aircraft = update.aircraftId() == null ? null : aircraftService.getEntity(update.aircraftId());
        checkCaptainRank(flight.getCaptain());
        checkSeats(aircraft, id);
        checkResources(flight.getScheduledDeparture(), flight.getScheduledArrival(), flight.getDepartureAirport(),
                flight.getArrivalAirport(), aircraft, flight.getCaptain(), flight.getFirstOfficer(), id);
        flight.changeAircraft(aircraft);
        return FlightDto.from(flight);
    }

    /** Supprime le vol et ses tarifs ; les demandes liées sont conservées, sans vol. */
    @Transactional
    public void delete(Long id) {
        repository.delete(getEntity(id));
    }

    private void apply(Flight flight, FlightRequest request, long flightId) {
        if (request.departureAirportId().equals(request.arrivalAirportId())) {
            throw new BusinessRuleException("Departure and arrival airports must be different");
        }
        if (!request.scheduledArrival().isAfter(request.scheduledDeparture())) {
            throw new BusinessRuleException("The scheduled arrival must be after the scheduled departure");
        }
        if (request.captainId() != null && request.captainId().equals(request.firstOfficerId())) {
            throw new BusinessRuleException("The captain and the first officer must be different pilots");
        }
        if (repository.existsByFlightNumberAndScheduledDepartureAndIdNot(
                request.flightNumber(), request.scheduledDeparture(), flightId)) {
            throw new ConflictException("Flight %s already exists at this departure time"
                    .formatted(request.flightNumber()));
        }

        Airport departure = airportService.getEntity(request.departureAirportId());
        Airport arrival = airportService.getEntity(request.arrivalAirportId());
        Aircraft aircraft = request.aircraftId() == null ? null : aircraftService.getEntity(request.aircraftId());
        Pilot captain = request.captainId() == null ? null : pilotService.getEntity(request.captainId());
        Pilot firstOfficer = request.firstOfficerId() == null ? null : pilotService.getEntity(request.firstOfficerId());
        FlightStatus status = request.status() == null ? FlightStatus.SCHEDULED : request.status();
        int delay = request.delayMinutes() == null ? 0 : request.delayMinutes();

        checkCaptainRank(captain);
        if (flightId != NO_ID) {
            checkSeats(aircraft, flightId);
        }
        if (status != FlightStatus.CANCELLED) {
            checkResources(request.scheduledDeparture(), request.scheduledArrival(), departure, arrival, aircraft,
                    captain, firstOfficer, flightId);
        }

        flight.update(request.flightNumber(), departure, arrival, request.scheduledDeparture(),
                request.scheduledArrival(), aircraft, captain, firstOfficer, status, delay);
    }

    private static void checkCaptainRank(Pilot captain) {
        if (captain != null && captain.getRank() != PilotRank.CAPTAIN) {
            throw new BusinessRuleException("Pilot %s does not have the CAPTAIN rank".formatted(captain.getFullName()));
        }
    }

    /** L'avion doit avoir assez de sièges pour les places déjà vendues sur le vol. */
    private void checkSeats(Aircraft aircraft, long flightId) {
        if (aircraft == null) {
            return;
        }
        int capacity = aircraft.getAircraftType().getSeatCount();
        long seatsSold = fareRepository.sumSeatsSold(flightId, NO_ID);
        if (seatsSold > capacity) {
            throw new BusinessRuleException("Aircraft %s has %d seats but %d are already sold"
                    .formatted(aircraft.getRegistration(), capacity, seatsSold));
        }
    }

    /**
     * Règles d'affectation : l'avion est actif, libre (ni vol ni maintenance sur le créneau)
     * et chaque pilote est qualifié sur son type, apte médicalement, disponible et non absent.
     */
    private void checkResources(Instant start, Instant end, Airport departure, Airport arrival, Aircraft aircraft,
                                Pilot captain, Pilot firstOfficer, long flightId) {
        if (aircraft != null) {
            if (!aircraft.isActive()) {
                throw new BusinessRuleException("Aircraft %s is out of service".formatted(aircraft.getRegistration()));
            }
            if (maintenanceRepository.existsOverlapping(aircraft.getId(), start, end, MaintenanceStatus.BLOCKING,
                    NO_ID)) {
                throw new ConflictException("Aircraft %s is in maintenance during this flight"
                        .formatted(aircraft.getRegistration()));
            }
            if (repository.existsAircraftOverlap(aircraft.getId(), start, end, flightId)) {
                throw new ConflictException("Aircraft %s is already assigned to another flight at this time"
                        .formatted(aircraft.getRegistration()));
            }
        }
        LocalDate departureDate = LocalDate.ofInstant(start, departure.getZoneId());
        LocalDate arrivalDate = LocalDate.ofInstant(end, arrival.getZoneId());
        for (Pilot pilot : new Pilot[] {captain, firstOfficer}) {
            if (pilot != null) {
                checkPilot(pilot, aircraft, start, end, departureDate, arrivalDate, flightId);
            }
        }
    }

    private void checkPilot(Pilot pilot, Aircraft aircraft, Instant start, Instant end, LocalDate departureDate,
                            LocalDate arrivalDate, long flightId) {
        String name = pilot.getFullName();
        if (!pilot.isActive()) {
            throw new BusinessRuleException("Pilot %s is deactivated".formatted(name));
        }
        if (aircraft != null && !pilot.isQualifiedOn(aircraft.getAircraftType())) {
            throw new BusinessRuleException("Pilot %s is not qualified on %s"
                    .formatted(name, aircraft.getAircraftType().getName()));
        }
        if (!pilot.isMedicallyFitOn(arrivalDate)) {
            throw new BusinessRuleException("The medical certificate of pilot %s is not valid on %s"
                    .formatted(name, arrivalDate));
        }
        if (crewRequestRepository.existsApprovedOverlapping(pilot.getId(), departureDate, arrivalDate,
                CrewRequestType.ABSENCES)) {
            throw new ConflictException("Pilot %s has an approved absence during this flight".formatted(name));
        }
        if (!repository.findPilotFlightsOverlapping(pilot.getId(), start, end, flightId).isEmpty()) {
            throw new ConflictException("Pilot %s is already assigned to another flight at this time"
                    .formatted(name));
        }
    }

    private Flight getEntity(Long id) {
        return repository.findById(id).orElseThrow(() -> notFound(id));
    }

    private static ResourceNotFoundException notFound(Long id) {
        return new ResourceNotFoundException("Flight", id);
    }
}
