import { Pipe, PipeTransform } from '@angular/core';
import { formatInZone, ZonedFormat } from './zoned-time';

/**
 * Affiche un instant UTC à l'heure locale d'un aéroport.
 *
 *   {{ flight.scheduledDeparture | airportTime: flight.departureAirport.timezone }}           → dim. 20 déc., 08:00
 *   {{ flight.scheduledDeparture | airportTime: flight.departureAirport.timezone : 'time' : true }} → 08:00 (UTC+1)
 *
 * Sans fuseau connu, l'heure est affichée en UTC.
 */
@Pipe({ name: 'airportTime' })
export class AirportTimePipe implements PipeTransform {
  transform(
    instant: string | Date | null | undefined,
    timeZone: string | null | undefined,
    format: ZonedFormat = 'short',
    withOffset = false,
  ): string {
    return formatInZone(instant, timeZone || 'UTC', format, withOffset);
  }
}
