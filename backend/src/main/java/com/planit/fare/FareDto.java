package com.planit.fare;

import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "Fare")
public record FareDto(Long id, Long flightId, String flightNumber, CabinClass cabinClass, BigDecimal price,
                      int seatsSold) {

    public static FareDto from(Fare fare) {
        return new FareDto(fare.getId(), fare.getFlight().getId(), fare.getFlight().getFlightNumber(),
                fare.getCabinClass(), fare.getPrice(), fare.getSeatsSold());
    }
}
