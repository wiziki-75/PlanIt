package com.planit.user;

import java.util.List;

import com.planit.common.BusinessRuleException;
import com.planit.common.ConflictException;
import com.planit.common.ResourceNotFoundException;
import com.planit.pilot.PilotRepository;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class UserService {

    private final UserRepository repository;
    private final PilotRepository pilotRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository repository, PilotRepository pilotRepository, PasswordEncoder passwordEncoder) {
        this.repository = repository;
        this.pilotRepository = pilotRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public List<UserDto> findAll(UserRole role) {
        Sort sort = Sort.by("lastName", "firstName");
        List<User> users = role == null ? repository.findAll(sort) : repository.findByRole(role, sort);
        return users.stream().map(UserDto::from).toList();
    }

    public UserDto findById(Long id) {
        return UserDto.from(getEntity(id));
    }

    public User getEntity(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("User", id));
    }

    @Transactional
    public UserDto create(UserRequest request) {
        if (request.password() == null || request.password().isBlank()) {
            throw new BusinessRuleException("A password is required to create a user");
        }
        if (repository.existsByEmailIgnoreCase(request.email())) {
            throw new ConflictException("A user with email %s already exists".formatted(request.email()));
        }
        User user = new User(request.lastName(), request.firstName(), normalize(request.email()),
                passwordEncoder.encode(request.password()), request.role());
        return UserDto.from(repository.save(user));
    }

    /**
     * Crée l'utilisateur d'un nouveau pilote. Le mot de passe est géré par Keycloak : le hash « ! »
     * ne correspond à aucun mot de passe (comme pour les utilisateurs repris de la migration V2).
     */
    @Transactional
    public User createPilotUser(String firstName, String lastName, String email) {
        if (repository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("A user with email %s already exists".formatted(email));
        }
        return repository.save(new User(lastName.trim(), firstName.trim(), normalize(email), "!", UserRole.PILOT));
    }

    @Transactional
    public UserDto update(Long id, UserRequest request) {
        User user = getEntity(id);
        if (repository.existsByEmailIgnoreCaseAndIdNot(request.email(), id)) {
            throw new ConflictException("A user with email %s already exists".formatted(request.email()));
        }
        if (request.role() != UserRole.PILOT && pilotRepository.existsByUserId(id)) {
            throw new BusinessRuleException("User %d has a pilot profile: its role must stay PILOT".formatted(id));
        }
        user.update(request.lastName(), request.firstName(), normalize(request.email()), request.role());
        return UserDto.from(user);
    }

    @Transactional
    public void changePassword(Long id, PasswordChangeRequest request) {
        getEntity(id).changePasswordHash(passwordEncoder.encode(request.password()));
    }

    @Transactional
    public void delete(Long id) {
        User user = getEntity(id);
        if (pilotRepository.existsByUserId(id)) {
            throw new ConflictException("User %d has a pilot profile: delete the pilot first".formatted(id));
        }
        repository.delete(user);
    }

    private static String normalize(String email) {
        return email.trim().toLowerCase();
    }
}
