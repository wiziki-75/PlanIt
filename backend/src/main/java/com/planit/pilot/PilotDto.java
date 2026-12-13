package com.planit.pilot;

public record PilotDto(Long id, String licenseNumber, String firstName, String lastName,
                       PilotRank rank, String email) {

    public static PilotDto from(Pilot pilot) {
        return new PilotDto(pilot.getId(), pilot.getLicenseNumber(), pilot.getFirstName(),
                pilot.getLastName(), pilot.getRank(), pilot.getEmail());
    }
}
