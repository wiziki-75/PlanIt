package com.planit.pilot;

import java.util.List;

import com.planit.common.ResourceNotFoundException;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class PilotService {

    private final PilotRepository repository;

    public PilotService(PilotRepository repository) {
        this.repository = repository;
    }

    public List<PilotDto> findAll() {
        return repository.findAll(Sort.by("lastName", "firstName")).stream().map(PilotDto::from).toList();
    }

    public PilotDto findById(Long id) {
        return repository.findById(id).map(PilotDto::from)
                .orElseThrow(() -> new ResourceNotFoundException("Pilot", id));
    }
}
