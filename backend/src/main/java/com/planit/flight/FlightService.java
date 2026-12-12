package com.planit.flight;

import java.util.List;

import com.planit.common.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class FlightService {

    private final FlightRepository repository;

    public FlightService(FlightRepository repository) {
        this.repository = repository;
    }

    public List<FlightDto> findAll() {
        return repository.findAllByOrderByScheduledDepartureAsc().stream().map(FlightDto::from).toList();
    }

    public FlightDto findById(Long id) {
        return repository.findWithDetailsById(id).map(FlightDto::from)
                .orElseThrow(() -> new ResourceNotFoundException("Flight", id));
    }
}
