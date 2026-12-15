import { Airport, Flight, RadarPosition } from '../../core/api/api.models';

/** Calculs de la carte des vols, sans dépendance à Angular ni à Leaflet pour être testés facilement. */

export interface LatLng {
  lat: number;
  lng: number;
}

const toRad = (degrees: number) => (degrees * Math.PI) / 180;
const toDeg = (radians: number) => (radians * 180) / Math.PI;

/** Point situé à la fraction t (0 à 1) du trajet le plus court (grand cercle) entre a et b. */
export function interpolate(a: LatLng, b: LatLng, t: number): LatLng {
  const [lat1, lng1, lat2, lng2] = [toRad(a.lat), toRad(a.lng), toRad(b.lat), toRad(b.lng)];
  const angle =
    2 *
    Math.asin(
      Math.sqrt(
        Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin((lng2 - lng1) / 2) ** 2,
      ),
    );
  if (angle === 0) return { ...a };
  const k1 = Math.sin((1 - t) * angle) / Math.sin(angle);
  const k2 = Math.sin(t * angle) / Math.sin(angle);
  const x = k1 * Math.cos(lat1) * Math.cos(lng1) + k2 * Math.cos(lat2) * Math.cos(lng2);
  const y = k1 * Math.cos(lat1) * Math.sin(lng1) + k2 * Math.cos(lat2) * Math.sin(lng2);
  const z = k1 * Math.sin(lat1) + k2 * Math.sin(lat2);
  return { lat: toDeg(Math.atan2(z, Math.hypot(x, y))), lng: toDeg(Math.atan2(y, x)) };
}

/** Cap (0° = nord, 90° = est) à suivre en partant de `from` pour aller vers `to`. */
export function bearing(from: LatLng, to: LatLng): number {
  const [lat1, lat2, dLng] = [toRad(from.lat), toRad(to.lat), toRad(to.lng - from.lng)];
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Distance en kilomètres entre deux points (grand cercle). */
export function distanceKm(a: LatLng, b: LatLng): number {
  const [lat1, lat2] = [toRad(a.lat), toRad(b.lat)];
  const h = Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(toRad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Point atteint en partant de `from` et en roulant `km` kilomètres dans la direction `headingDegrees`. */
export function destination(from: LatLng, headingDegrees: number, km: number): LatLng {
  const [lat1, lng1, theta, delta] = [toRad(from.lat), toRad(from.lng), toRad(headingDegrees), km / 6371];
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(delta) + Math.cos(lat1) * Math.sin(delta) * Math.cos(theta));
  const lng2 =
    lng1 + Math.atan2(Math.sin(theta) * Math.sin(delta) * Math.cos(lat1), Math.cos(delta) - Math.sin(lat1) * Math.sin(lat2));
  return { lat: toDeg(lat2), lng: ((toDeg(lng2) + 540) % 360) - 180 };
}

/** Trajectoire d'un vol : points du grand cercle entre les deux aéroports. */
export function route(from: LatLng, to: LatLng, steps = 48): LatLng[] {
  return Array.from({ length: steps + 1 }, (_, i) => interpolate(from, to, i / steps));
}

/** Horaires réels du vol : prévus + retard (l'API les fournit déjà, le calcul sert de secours). */
function times(flight: Flight): { departure: number; arrival: number } {
  const delay = (flight.delayMinutes ?? 0) * 60_000;
  return {
    departure: Date.parse(flight.estimatedDeparture ?? flight.scheduledDeparture) + (flight.estimatedDeparture ? 0 : delay),
    arrival: Date.parse(flight.estimatedArrival ?? flight.scheduledArrival) + (flight.estimatedArrival ? 0 : delay),
  };
}

/** Avancement du vol entre 0 (décollage) et 1 (arrivée), ou null s'il n'est pas en cours. */
export function flightProgress(flight: Flight, now: Date): number | null {
  if (flight.status !== 'DEPARTED') return null;
  const { departure, arrival } = times(flight);
  const time = now.getTime();
  if (!(arrival > departure) || time < departure || time >= arrival) return null;
  return (time - departure) / (arrival - departure);
}

/** Un vol en cours, avec les éléments nécessaires à son affichage sur la carte. */
export interface LiveFlight {
  flight: Flight;
  from: Airport;
  to: Airport;
  progress: number;
  position: LatLng;
  /** Cap de l'avion : vers l'aéroport d'arrivée (simulé) ou cap réel (radar). */
  heading: number;
  /** « radar » : position réelle lue sur OpenSky ; « simulated » : calculée d'après les horaires. */
  source: 'radar' | 'simulated';
  altitudeMeters: number | null;
  speedKmh: number | null;
}

/** Au-delà de ce délai sans nouvelle du radar, la position réelle n'est plus utilisée. */
export const RADAR_MAX_AGE_MS = 10 * 60_000;
/** Une position réelle est prolongée (vitesse × temps écoulé) au plus pendant ce délai. */
const EXTRAPOLATION_MAX_MS = 5 * 60_000;

function coordinates(airport: Airport | undefined): LatLng | null {
  return airport && airport.latitude !== null && airport.longitude !== null
    ? { lat: Number(airport.latitude), lng: Number(airport.longitude) }
    : null;
}

export function airportPosition(airport: Airport): LatLng | null {
  return coordinates(airport);
}

/**
 * Vols en cours à l'instant `now`. Un vol retrouvé sur le radar est placé à sa position réelle (prolongée
 * avec sa vitesse entre deux relevés) ; les autres sont simulés d'après leurs horaires (retard compris)
 * et les coordonnées des aéroports.
 */
export function liveFlights(flights: Flight[], airports: Airport[], now: Date, radar: RadarPosition[] = []): LiveFlight[] {
  const byId = new Map(airports.map((a) => [a.id, a]));
  const radarByFlight = new Map(radar.map((r) => [r.flightId, r]));
  const live: LiveFlight[] = [];
  for (const flight of flights) {
    const from = byId.get(flight.departureAirport.id);
    const to = byId.get(flight.arrivalAirport.id);
    const start = coordinates(from);
    const end = coordinates(to);
    if (!from || !to || !start || !end) continue;

    const real = radarByFlight.get(flight.id);
    const age = real ? now.getTime() - Date.parse(real.observedAt) : Infinity;
    if (real && flight.status === 'DEPARTED' && !real.onGround && age <= RADAR_MAX_AGE_MS) {
      let position: LatLng = { lat: real.latitude, lng: real.longitude };
      if (real.headingDegrees !== null && real.speedMetersPerSecond !== null) {
        const seconds = Math.max(0, Math.min(age, EXTRAPOLATION_MAX_MS)) / 1000;
        position = destination(position, real.headingDegrees, (real.speedMetersPerSecond * seconds) / 1000);
      }
      const total = distanceKm(start, end);
      const progress = total === 0 ? 0 : Math.min(1, Math.max(0, distanceKm(start, position) / total));
      live.push({
        flight, from, to, progress, position,
        heading: real.headingDegrees ?? bearing(position, end),
        source: 'radar',
        altitudeMeters: real.altitudeMeters,
        speedKmh: real.speedMetersPerSecond === null ? null : real.speedMetersPerSecond * 3.6,
      });
      continue;
    }

    const progress = flightProgress(flight, now);
    if (progress === null) continue;
    const position = interpolate(start, end, progress);
    live.push({
      flight, from, to, progress, position,
      heading: bearing(position, end),
      source: 'simulated',
      altitudeMeters: null,
      speedKmh: null,
    });
  }
  return live.sort((a, b) => a.flight.flightNumber.localeCompare(b.flight.flightNumber));
}

/** Heure d'arrivée affichée dans le fuseau de l'aéroport d'arrivée (ex. « 14:35 »). */
export function formatLocalTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone }).format(new Date(iso));
}
