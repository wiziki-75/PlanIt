package com.planit.profile;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Mon profil : pas d'id dans l'URL, l'utilisateur est celui du jeton. */
@RestController
@RequestMapping("/api/me/profile")
@Tag(name = "Me")
public class ProfileController {

    private final ProfileService service;

    public ProfileController(ProfileService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "Get my profile", description = "With the pilot block if the user has a pilot profile.")
    public ProfileDto get() {
        return service.get();
    }

    @PutMapping
    @Operation(summary = "Update my first and last name", description = "The e-mail and the role cannot be changed here.")
    public ProfileDto update(@Valid @RequestBody ProfileUpdateRequest request) {
        return service.update(request);
    }
}