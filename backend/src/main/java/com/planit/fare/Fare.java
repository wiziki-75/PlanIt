package com.planit.fare;

import java.math.BigDecimal;

import com.planit.flight.Flight;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;

/** Tarif d'une classe de cabine sur un vol, et nombre de places vendues dans cette classe. */
@Entity
public class Fare {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "flight_id")
    private Flight flight;

    @Enumerated(EnumType.STRING)
    @Column(name = "cabin_class", nullable = false)
    private CabinClass cabinClass;

    @Column(nullable = false)
    private BigDecimal price;

    @Column(name = "seats_sold", nullable = false)
    private int seatsSold;

    protected Fare() {
    }

    public Fare(Flight flight, CabinClass cabinClass, BigDecimal price, int seatsSold) {
        this.flight = flight;
        update(cabinClass, price, seatsSold);
    }

    public void update(CabinClass cabinClass, BigDecimal price, int seatsSold) {
        this.cabinClass = cabinClass;
        this.price = price;
        this.seatsSold = seatsSold;
    }

    public Long getId() {
        return id;
    }

    public Flight getFlight() {
        return flight;
    }

    public CabinClass getCabinClass() {
        return cabinClass;
    }

    public BigDecimal getPrice() {
        return price;
    }

    public int getSeatsSold() {
        return seatsSold;
    }
}
