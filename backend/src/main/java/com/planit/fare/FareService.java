package com.planit.fare;

import java.util.List;

import com.planit.common.BusinessRuleException;
import com.planit.common.ConflictException;
import com.planit.common.ResourceNotFoundException;
import com.planit.flight.Flight;
import com.planit.flight.FlightRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class FareService {

    private static final long NO_ID = -1L;

    private final FareRepository repository;
    private final FlightRepository flightRepository;

    public FareService(FareRepository repository, FlightRepository flightRepository) {
        this.repository = repository;
        this.flightRepository = flightRepository;
    }

    public List<FareDto> findAll(Long flightId) {
        List<Fare> fares = flightId == null ? repository.findAllOrdered()
                : repository.findByFlightIdOrderByCabinClass(flightId);
        return fares.stream().map(FareDto::from).toList();
    }

    public FareDto findById(Long id) {
        return FareDto.from(repository.findWithFlightById(id).orElseThrow(() -> notFound(id)));
    }

    @Transactional
    public FareDto create(FareRequest request) {
        Flight flight = flightRepository.findById(request.flightId())
                .orElseThrow(() -> new ResourceNotFoundException("Flight", request.flightId()));
        if (repository.existsByFlightIdAndCabinClass(flight.getId(), request.cabinClass())) {
            throw duplicate(flight, request.cabinClass());
        }
        checkCapacity(flight, request.seatsSold(), NO_ID);
        Fare fare = new Fare(flight, request.cabinClass(), request.price(), request.seatsSold());
        return FareDto.from(repository.save(fare));
    }

    @Transactional
    public FareDto update(Long id, FareRequest request) {
        Fare fare = repository.findWithFlightById(id).orElseThrow(() -> notFound(id));
        Flight flight = fare.getFlight();
        if (repository.existsByFlightIdAndCabinClassAndIdNot(flight.getId(), request.cabinClass(), id)) {
            throw duplicate(flight, request.cabinClass());
        }
        checkCapacity(flight, request.seatsSold(), id);
        fare.update(request.cabinClass(), request.price(), request.seatsSold());
        return FareDto.from(fare);
    }

    @Transactional
    public void delete(Long id) {
        repository.delete(repository.findById(id).orElseThrow(() -> notFound(id)));
    }

    /** Les places vendues, toutes classes confondues, ne dépassent pas la capacité de l'avion affecté. */
    private void checkCapacity(Flight flight, int seatsSold, long excludedFareId) {
        if (flight.getAircraft() == null) {
            return;
        }
        int capacity = flight.getAircraft().getAircraftType().getSeatCount();
        long total = repository.sumSeatsSold(flight.getId(), excludedFareId) + seatsSold;
        if (total > capacity) {
            throw new BusinessRuleException("Flight %s would have %d seats sold for %d seats on board"
                    .formatted(flight.getFlightNumber(), total, capacity));
        }
    }

    private static ResourceNotFoundException notFound(Long id) {
        return new ResourceNotFoundException("Fare", id);
    }

    private static ConflictException duplicate(Flight flight, CabinClass cabinClass) {
        return new ConflictException("Flight %s already has a %s fare".formatted(flight.getFlightNumber(), cabinClass));
    }
}
