package com.planit.airport;

import java.util.List;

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
        return repository.findById(id).map(AirportDto::from)
                .orElseThrow(() -> new ResourceNotFoundException("Airport", id));
    }
}
