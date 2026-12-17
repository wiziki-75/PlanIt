import { CrewRequest, Flight, Pilot } from '../../core/api/api.models';
import { formatInZone } from '../../shared/zoned-time';
import { isoDay } from '../flights/flight-filters';
import { periodOf } from '../planning/planning.rules';
import { daysUntil, medicalStatus, parseIsoDate } from '../profile/profile.rules';

/**
 * Tableau de bord du pilote (PLANIT-9), sans dépendance à Angular : prochain vol, heures prévues,
 * alertes. Les vols sont ceux renvoyés par l'API, qui ne donne au pilote que les siens.
 * Les semaines et les mois sont ceux du navigateur, comme dans le planning.
 */

/** Les vols annulés ou retardés sont signalés s'ils partent dans les 7 prochains jours. */
export const ALERT_HORIZON_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

// --- Prochain vol -------------------------------------------------------------------------------

/**
 * Vol en cours ou prochain vol : le premier vol ni annulé ni arrivé dont l'arrivée estimée n'est pas passée.
 * Null si le pilote n'a aucun vol à venir.
 */
export function nextFlight(flights: Flight[], now: Date = new Date()): Flight | null {
  return (
    flights
      .filter((f) => f.status !== 'CANCELLED' && f.status !== 'ARRIVED' && Date.parse(f.estimatedArrival) > now.getTime())
      .sort((a, b) => Date.parse(a.estimatedDeparture) - Date.parse(b.estimatedDeparture))[0] ?? null
  );
}

/** Le vol a décollé et n'est pas encore arrivé. */
export function isInFlight(flight: Flight): boolean {
  return flight.status === 'DEPARTED';
}

/** L'autre membre de l'équipage, vu par le pilote `pilotId` ; null s'il n'est pas encore affecté. */
export function crewMate(flight: Flight, pilotId: number): { fullName: string; role: string } | null {
  if (flight.captain?.id === pilotId) {
    return flight.firstOfficer ? { fullName: flight.firstOfficer.fullName, role: 'Copilote' } : null;
  }
  return flight.captain ? { fullName: flight.captain.fullName, role: 'Commandant de bord' } : null;
}

/** Ex. « +25 min », « +1 h 10 » ; chaîne vide si le vol est à l'heure. */
export function delayLabel(flight: Pick<Flight, 'delayMinutes'>): string {
  return flight.delayMinutes > 0 ? `+${formatMinutes(flight.delayMinutes)}` : '';
}

// --- Heures de vol ------------------------------------------------------------------------------

export interface PlannedHours {
  flights: number;
  minutes: number;
}

/**
 * Vols non annulés qui partent dans [start, end[ et leur durée prévue cumulée (départ prévu à arrivée prévue,
 * sans le retard). Un vol à cheval sur deux périodes compte dans celle de son départ.
 */
export function plannedHours(flights: Flight[], start: number, end: number): PlannedHours {
  const counted = flights.filter((f) => {
    const departure = Date.parse(f.scheduledDeparture);
    return f.status !== 'CANCELLED' && departure >= start && departure < end;
  });
  const minutes = counted.reduce(
    (sum, f) => sum + Math.max(0, Math.round((Date.parse(f.scheduledArrival) - Date.parse(f.scheduledDeparture)) / 60_000)),
    0,
  );
  return { flights: counted.length, minutes };
}

/** Semaine du lundi au dimanche qui contient `now`, en millisecondes. */
export function weekOf(now: Date = new Date()): { start: number; end: number } {
  const { start, end } = periodOf(isoDay(now), 'week');
  return { start, end };
}

/** Mois calendaire qui contient `now`, en millisecondes. */
export function monthOf(now: Date = new Date()): { start: number; end: number } {
  return {
    start: new Date(now.getFullYear(), now.getMonth(), 1).getTime(),
    end: new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime(),
  };
}

/** Ex. « 0 h », « 45 min », « 12 h 30 ». */
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return rest ? `${rest} min` : '0 h';
  return rest ? `${hours} h ${String(rest).padStart(2, '0')}` : `${hours} h`;
}

// --- Alertes ------------------------------------------------------------------------------------

/** Du plus urgent au moins urgent. */
const ALERT_TONES = ['danger', 'warning', 'info'] as const;

export interface PilotAlert {
  tone: (typeof ALERT_TONES)[number];
  message: string;
  /** Vol concerné, pour ouvrir son détail. */
  flightId?: number;
}

/**
 * Alertes du pilote, les plus urgentes d'abord :
 * - ses vols annulés ou retardés qui partent dans les 7 prochains jours ;
 * - sa visite médicale expirée ou qui expire dans moins de 30 jours ;
 * - ses demandes en attente de réponse.
 */
export function pilotAlerts(
  flights: Flight[],
  requests: CrewRequest[],
  pilot: Pick<Pilot, 'medicalExpiryDate'> | null,
  now: Date = new Date(),
): PilotAlert[] {
  const alerts: PilotAlert[] = [];
  const horizon = now.getTime() + ALERT_HORIZON_DAYS * DAY_MS;
  const upcoming = flights
    .filter((f) => {
      const departure = Date.parse(f.scheduledDeparture);
      return Date.parse(f.estimatedArrival) > now.getTime() && departure < horizon && f.status !== 'ARRIVED';
    })
    .sort((a, b) => Date.parse(a.scheduledDeparture) - Date.parse(b.scheduledDeparture));

  for (const flight of upcoming) {
    const when = formatInZone(flight.scheduledDeparture, flight.departureAirport.timezone, 'short');
    if (flight.status === 'CANCELLED') {
      alerts.push({ tone: 'danger', flightId: flight.id, message: `Le vol ${flight.flightNumber} du ${when} est annulé.` });
    } else if (flight.status === 'DELAYED' || flight.delayMinutes > 0) {
      const estimated = formatInZone(flight.estimatedDeparture, flight.departureAirport.timezone, 'time');
      const delay = flight.delayMinutes > 0 ? ` de ${formatMinutes(flight.delayMinutes)}` : '';
      alerts.push({
        tone: 'warning',
        flightId: flight.id,
        message: `Le vol ${flight.flightNumber} du ${when} est retardé${delay} : départ estimé à ${estimated}.`,
      });
    }
  }

  if (pilot) {
    const status = pilot.medicalExpiryDate ? medicalStatus(pilot.medicalExpiryDate, now) : 'EXPIRED';
    if (status === 'EXPIRED') {
      alerts.push({
        tone: 'danger',
        message: pilot.medicalExpiryDate
          ? `Votre visite médicale a expiré le ${frenchDate(pilot.medicalExpiryDate)}.`
          : 'Aucune visite médicale valide enregistrée.',
      });
    } else if (status === 'EXPIRING_SOON') {
      const days = daysUntil(pilot.medicalExpiryDate!, now);
      alerts.push({
        tone: 'warning',
        message: `Votre visite médicale expire ${days === 0 ? "aujourd'hui" : `dans ${days} jour${days > 1 ? 's' : ''}`} (le ${frenchDate(pilot.medicalExpiryDate!)}).`,
      });
    }
  }

  const pending = requests.filter((r) => r.status === 'PENDING').length;
  if (pending) {
    alerts.push({
      tone: 'info',
      message: pending === 1 ? '1 demande en attente de réponse.' : `${pending} demandes en attente de réponse.`,
    });
  }

  // Tri stable : l'ordre chronologique des vols est gardé à urgence égale.
  return alerts.sort((a, b) => ALERT_TONES.indexOf(a.tone) - ALERT_TONES.indexOf(b.tone));
}

/** « 2027-01-10 » → « 10/01/2027 ». */
function frenchDate(iso: string): string {
  return parseIsoDate(iso).toLocaleDateString('fr-FR');
}
