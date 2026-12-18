package com.planit.radar;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Passe d'un numéro de vol (« AF1180 », code IATA de la compagnie) à l'indicatif radio utilisé par les
 * transpondeurs (« AFR1180 », code ICAO). C'est cet indicatif que le service radar permet de retrouver.
 */
final class Callsigns {

    private static final Map<String, String> ICAO_BY_IATA = Map.ofEntries(
            Map.entry("AF", "AFR"), Map.entry("BA", "BAW"), Map.entry("LH", "DLH"), Map.entry("KL", "KLM"),
            Map.entry("IB", "IBE"), Map.entry("VY", "VLG"), Map.entry("U2", "EZY"), Map.entry("FR", "RYR"),
            Map.entry("TO", "TVF"), Map.entry("SN", "BEL"), Map.entry("LX", "SWR"), Map.entry("TP", "TAP"),
            Map.entry("AT", "RAM"), Map.entry("AZ", "ITY"), Map.entry("EI", "EIN"), Map.entry("SK", "SAS"),
            Map.entry("AY", "FIN"), Map.entry("OS", "AUA"), Map.entry("DL", "DAL"), Map.entry("AA", "AAL"),
            Map.entry("UA", "UAL"), Map.entry("EK", "UAE"), Map.entry("QR", "QTR"), Map.entry("TK", "THY"),
            Map.entry("LO", "LOT"), Map.entry("EW", "EWG"), Map.entry("HV", "TRA"), Map.entry("W6", "WZZ"));

    private Callsigns() {
    }

    /**
     * Indicatifs possibles du vol (les numéros à zéros initiaux s'écrivent des deux façons),
     * vide si la compagnie n'est pas connue : par exemple les vols fictifs « PL101 ».
     */
    static List<String> candidates(String flightNumber) {
        String number = flightNumber == null ? "" : flightNumber.trim().toUpperCase();
        String icao;
        String digits;
        if (number.length() > 3 && ICAO_BY_IATA.containsValue(number.substring(0, 3))) {
            icao = number.substring(0, 3);
            digits = number.substring(3);
        } else if (number.length() > 2 && ICAO_BY_IATA.containsKey(number.substring(0, 2))) {
            icao = ICAO_BY_IATA.get(number.substring(0, 2));
            digits = number.substring(2);
        } else {
            return List.of();
        }
        List<String> candidates = new ArrayList<>();
        candidates.add(icao + digits);
        String withoutZeros = digits.replaceFirst("^0+(?=.)", "");
        if (!withoutZeros.equals(digits)) {
            candidates.add(icao + withoutZeros);
        }
        return candidates;
    }
}
