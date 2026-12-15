package com.planit.security;

import com.planit.pilot.Pilot;
import com.planit.user.User;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/me")
@Tag(name = "Me")
public class MeController {

    private final CurrentUser currentUser;

    public MeController(CurrentUser currentUser) {
        this.currentUser = currentUser;
    }

    @GetMapping
    @Transactional(readOnly = true)
    @Operation(summary = "Get the connected user",
            description = "Identity from the Keycloak token, with the PlanIt user and pilot profile linked to the Keycloak account.")
    public MeDto me() {
        var user = currentUser.user();
        return new MeDto(
                currentUser.username().orElse(null),
                currentUser.email().orElse(null),
                currentUser.firstName().orElse(null),
                currentUser.lastName().orElse(null),
                currentUser.roles(),
                user.map(User::getId).orElse(null),
                currentUser.pilot().map(Pilot::getId).orElse(null));
    }
}