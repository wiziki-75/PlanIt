package com.planit.profile;

import com.planit.pilot.PilotRepository;
import com.planit.security.CurrentUser;
import com.planit.user.User;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Profil de l'utilisateur connecté, retrouvé grâce à son jeton : jamais celui d'un autre. */
@Service
@Transactional(readOnly = true)
public class ProfileService {

    private final CurrentUser currentUser;
    private final PilotRepository pilotRepository;

    public ProfileService(CurrentUser currentUser, PilotRepository pilotRepository) {
        this.currentUser = currentUser;
        this.pilotRepository = pilotRepository;
    }

    public ProfileDto get() {
        return toDto(requireUser());
    }

    /** Seuls le prénom et le nom changent : l'e-mail est géré par Keycloak, le rôle par un admin. */
    @Transactional
    public ProfileDto update(ProfileUpdateRequest request) {
        User user = requireUser();
        user.update(request.lastName().trim(), request.firstName().trim(), user.getEmail(), user.getRole());
        return toDto(user);
    }

    private User requireUser() {
        return currentUser.user().orElseThrow(() ->
                new AccessDeniedException("No PlanIt user is linked to your account (matched by email)"));
    }

    private ProfileDto toDto(User user) {
        return ProfileDto.from(user, pilotRepository.findByUserId(user.getId()).orElse(null));
    }
}