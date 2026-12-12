package com.planit.aircraft;

import java.util.List;

import com.planit.common.ResourceNotFoundException;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class AircraftService {

    private final AircraftRepository repository;

    public AircraftService(AircraftRepository repository) {
        this.repository = repository;
    }

    public List<AircraftDto> findAll() {
        return repository.findAll(Sort.by("registration")).stream().map(AircraftDto::from).toList();
    }

    public AircraftDto findById(Long id) {
        return repository.findById(id).map(AircraftDto::from)
                .orElseThrow(() -> new ResourceNotFoundException("Aircraft", id));
    }
}
