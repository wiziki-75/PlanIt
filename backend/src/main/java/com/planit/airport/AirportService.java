package com.planit.airport;

import java.time.DateTimeException;
import java.time.ZoneId;
import java.util.List;

import com.planit.common.BusinessRuleException;
import com.planit.common.ConflictException;
import com.planit.common.ResourceNotFoundException;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class AirportService {

    private final AirportRepository repository;

    public AirportService(AirportRepository repository) {
        this.repository = repository;
    }

    public List<AirportDto> findAll() {
        return repository.findAll(Sort.by("iataCode")).stream().map(AirportDto::from).toList();
    }

    public AirportDto findById(Long id) {
        return AirportDto.from(getEntity(id));
    }

    public Airport getEntity(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Airport", id));
    }

    @Transactional
    public AirportDto create(AirportRequest request) {
        checkTimezone(request.timezone());
        if (repository.existsByIataCode(request.iataCode())) {
            throw duplicate(request);
        }
        Airport airport = new Airport(request.iataCode(), request.name(), request.city(), request.country(),
                request.timezone(), request.latitude(), request.longitude());
        return AirportDto.from(repository.save(airport));
    }

    @Transactional
    public AirportDto update(Long id, AirportRequest request) {
        Airport airport = getEntity(id);
        checkTimezone(request.timezone());
        if (repository.existsByIataCodeAndIdNot(request.iataCode(), id)) {
            throw duplicate(request);
        }
        airport.update(request.iataCode(), request.name(), request.city(), request.country(),
                request.timezone(), request.latitude(), request.longitude());
        return AirportDto.from(airport);
    }

    /** Refusé par la base (409) si des vols partent de cet aéroport ou y arrivent. */
    @Transactional
    public void delete(Long id) {
        repository.delete(getEntity(id));
        repository.flush();
    }

    private static void checkTimezone(String timezone) {
        try {
            ZoneId.of(timezone);
        } catch (DateTimeException ex) {
            throw new BusinessRuleException("Unknown time zone: " + timezone);
        }
    }

    private static ConflictException duplicate(AirportRequest request) {
        return new ConflictException("An airport with IATA code %s already exists".formatted(request.iataCode()));
    }
}
