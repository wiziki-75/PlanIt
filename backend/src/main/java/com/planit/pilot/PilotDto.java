package com.planit.pilot;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;

import com.planit.aircrafttype.AircraftTypeDto;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "Pilot")
public record PilotDto(
        Long id,
        Long userId,
        String licenseNumber,
        @Schema(description = "From the linked user") String firstName,
        @Schema(description = "From the linked user") String lastName,
        @Schema(description = "From the linked user") String email,
        LocalDate birthDate,
        PilotRank rank,
        LocalDate medicalExpiryDate,
        @Schema(description = "True if the medical certificate is valid today") boolean medicalValid,
        BigDecimal flightHours,
        @Schema(description = "False when the pilot is deactivated (kept for the flight history)") boolean active,
        @Schema(description = "Aircraft types the pilot is qualified on") List<AircraftTypeDto.Summary> qualifications) {

    public static PilotDto from(Pilot pilot) {
        var user = pilot.getUser();
        List<AircraftTypeDto.Summary> qualifications = pilot.getQualifications().stream()
                .map(AircraftTypeDto.Summary::from)
                .sorted(Comparator.comparing(AircraftTypeDto.Summary::name))
                .toList();
        return new PilotDto(pilot.getId(), user.getId(), pilot.getLicenseNumber(), user.getFirstName(),
                user.getLastName(), user.getEmail(), pilot.getBirthDate(), pilot.getRank(),
                pilot.getMedicalExpiryDate(), pilot.isMedicallyFitOn(LocalDate.now()), pilot.getFlightHours(),
                pilot.isActive(), qualifications);
    }
}
