package com.planit.profile;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import com.planit.aircrafttype.AircraftType;
import com.planit.pilot.Pilot;
import com.planit.pilot.PilotRank;
import com.planit.user.User;
import com.planit.user.UserRole;
import io.swagger.v3.oas.annotations.media.Schema;

/** Profil de l'utilisateur connecté : identité PlanIt et, pour un pilote, ses informations en lecture seule. */
@Schema(name = "Profile")
public record ProfileDto(
        Long id,
        String firstName,
        String lastName,
        @Schema(description = "Managed by Keycloak: read-only") String email,
        UserRole role,
        @Schema(description = "Only for a user with a pilot profile, null otherwise") PilotProfile pilot) {

    @Schema(name = "PilotProfile")
    public record PilotProfile(
            LocalDate birthDate,
            PilotRank rank,
            LocalDate medicalExpiryDate,
            BigDecimal flightHours,
            @Schema(description = "Names of the aircraft types the pilot is qualified on", example = "[\"A320neo\"]")
            List<String> qualifications) {

        static PilotProfile from(Pilot pilot) {
            List<String> qualifications = pilot.getQualifications().stream()
                    .map(AircraftType::getName)
                    .sorted()
                    .toList();
            return new PilotProfile(pilot.getBirthDate(), pilot.getRank(), pilot.getMedicalExpiryDate(),
                    pilot.getFlightHours(), qualifications);
        }
    }

    static ProfileDto from(User user, Pilot pilot) {
        return new ProfileDto(user.getId(), user.getFirstName(), user.getLastName(), user.getEmail(),
                user.getRole(), pilot == null ? null : PilotProfile.from(pilot));
    }
}