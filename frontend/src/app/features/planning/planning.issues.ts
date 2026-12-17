import { Aircraft, CrewRequest, Flight, Maintenance, Pilot } from '../../core/api/api.models';
import { Conflict, ConflictCode, flightConflicts, isCancellable } from '../flights/flight.rules';

/**
 * Problèmes des vols affichés sur le planning (PLANIT-7), sans dépendance à Angular :
 * - les conflits enfreignent une règle de PLANIT-6 : l'API refuse de les créer ;
 * - les avertissements signalent une organisation fragile (retard en chaîne, escale courte…) sans rien interdire.
 */

/** Données affichées, chargées ensemble pour que le planning et les indicateurs disent la même chose. */
export interface PlanningData {
  aircraft: Aircraft[];
  pilots: Pilot[];
  flights: Flight[];
  maintenances: Maintenance[];
  /** Absences acceptées. */
  crewRequests: CrewRequest[];
}

export type WarningCode = 'DELAY_CHAIN' | 'WRONG_AIRPORT' | 'SHORT_TURNAROUND' | 'CREW_INCOMPLETE';

export interface Issue {
  severity: 'conflict' | 'warning';
  code: ConflictCode | WarningCode;
  /** Raison courte, écrite sur le bloc. */
  label: string;
  /** Phrase complète : infobulle, liste des alertes et panneau de détail. */
  message: string;
}

const LABELS: Record<ConflictCode | WarningCode, string> = {
  SAME_AIRPORT: 'Aéroports identiques',
  ARRIVAL_NOT_AFTER_DEPARTURE: 'Horaires incohérents',
  DUPLICATE_FLIGHT_NUMBER: 'Vol en double',
  SAME_PILOT: 'Équipage en double',
  AIRCRAFT_INACTIVE: 'Avion hors service',
  AIRCRAFT_IN_MAINTENANCE: 'En maintenance',
  AIRCRAFT_BUSY: 'Avion déjà pris',
  PILOT_INACTIVE: 'Pilote désactivé',
  CAPTAIN_RANK: 'Grade insuffisant',
  NOT_QUALIFIED: 'Pilote non qualifié',
  MEDICAL_EXPIRED: 'Visite méd. expirée',
  PILOT_ON_LEAVE: 'Pilote absent',
  PILOT_BUSY: 'Pilote déjà pris',
  DELAY_CHAIN: 'Retard en chaîne',
  WRONG_AIRPORT: 'Avion mal placé',
  SHORT_TURNAROUND: 'Escale courte',
  CREW_INCOMPLETE: 'Équipage incomplet',
};

/** Un vol change d'avion tant qu'il n'est ni parti, ni arrivé, ni annulé (même règle que l'API). */
export function isMovable(flight: Flight): boolean {
  return isCancellable(flight);
}

// --- Conflits -----------------------------------------------------------------------------------

/** Conflits qu'aurait le vol sur cet avion (null : sans avion), avec les règles de PLANIT-6. */
export function conflictsOn(flight: Flight, aircraft: Aircraft | null, data: PlanningData): Issue[] {
  const pilot = (id: number | undefined) => data.pilots.find((p) => p.id === id) ?? null;
  return flightConflicts(
    { ...flight, aircraft, captain: pilot(flight.captain?.id), firstOfficer: pilot(flight.firstOfficer?.id) },
    data,
  ).map(({ code, message }: Conflict) => ({ severity: 'conflict', code, label: LABELS[code], message }));
}

/**
 * Conflits de chaque vol, par identifiant (seulement les vols qui en ont).
 * Un vol arrivé ou annulé n'est plus signalé : il n'y a plus rien à réorganiser, et un pilote désactivé
 * depuis ferait ressortir tous ses anciens vols.
 */
export function allConflicts(data: PlanningData): Map<number, Issue[]> {
  const result = new Map<number, Issue[]>();
  for (const flight of data.flights) {
    if (flight.status === 'ARRIVED' || flight.status === 'CANCELLED') continue;
    const aircraft = data.aircraft.find((a) => a.id === flight.aircraft?.id) ?? null;
    const conflicts = conflictsOn(flight, aircraft, data);
    if (conflicts.length) result.set(flight.id, conflicts);
  }
  return result;
}

// --- Avertissements -----------------------------------------------------------------------------

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** Temps conseillé au sol entre deux vols d'un même avion. */
export const MIN_TURNAROUND_MINUTES = 45;
/** Un équipage incomplet est signalé à l'approche du vol : plus tôt, il est normal de ne pas l'avoir encore affecté. */
export const CREW_NOTICE_HOURS = 72;
/**
 * Au-delà de ce délai entre deux départs, on ne compare plus un vol au précédent. Ces vols sont toujours chargés
 * (voir loadWindow) : les alertes d'un jour sont donc les mêmes dans la vue jour et dans la vue semaine.
 */
export const PREVIOUS_FLIGHT_HOURS = 48;

/** Vol avec ses horaires prévisibles : retard annoncé, puis repoussé par les retards des vols précédents. */
interface Leg {
  flight: Flight;
  start: number;
  end: number;
  departure: number;
  arrival: number;
}

/** Avertissements des vols pas encore partis, par identifiant. */
export function allWarnings(data: PlanningData, now: Date): Map<number, Issue[]> {
  const result = new Map<number, Issue[]>();
  const legs: Leg[] = data.flights
    .filter((flight) => flight.status !== 'CANCELLED')
    .map((flight) => ({
      flight,
      start: Date.parse(flight.scheduledDeparture),
      end: Date.parse(flight.scheduledArrival),
      departure: Date.parse(flight.estimatedDeparture),
      arrival: Date.parse(flight.estimatedArrival),
    }))
    .sort((a, b) => a.start - b.start);

  /** Vols déjà parcourus de chaque avion et de chaque pilote. */
  const history = new Map<string, Leg[]>();
  for (const leg of legs) {
    const resources = resourcesOf(leg.flight);
    if (isMovable(leg.flight)) {
      const warnings = legWarnings(leg, resources, history, now);
      if (warnings.length) result.set(leg.flight.id, warnings);
    }
    for (const { key } of resources) {
      const flown = history.get(key);
      if (flown) flown.push(leg);
      else history.set(key, [leg]);
    }
  }
  return result;
}

interface Resource {
  key: string;
  name: string;
}

function resourcesOf({ aircraft, captain, firstOfficer }: Flight): Resource[] {
  const resources: Resource[] = [];
  if (aircraft) resources.push({ key: `aircraft-${aircraft.id}`, name: aircraft.registration });
  for (const pilot of [captain, firstOfficer]) {
    if (pilot) resources.push({ key: `pilot-${pilot.id}`, name: pilot.fullName });
  }
  return resources;
}

/** Compare un vol au vol précédent de son avion et de ses pilotes. Repousse `leg` si un retard l'atteint. */
function legWarnings(leg: Leg, resources: Resource[], history: Map<string, Leg[]>, now: Date): Issue[] {
  const { flight } = leg;
  const warnings: Issue[] = [];
  /** Noms (avion, pilotes) qui arriveront trop tard, regroupés par vol précédent. */
  const late = new Map<Leg, string[]>();

  for (const { key, name } of resources) {
    const previous = previousLeg(history.get(key), leg);
    if (previous && previous.flight.status !== 'ARRIVED' && previous.arrival > leg.departure) {
      late.set(previous, [...(late.get(previous) ?? []), name]);
    }
  }
  for (const [previous, names] of late) {
    warnings.push(
      warning(
        'DELAY_CHAIN',
        `${new Intl.ListFormat('fr').format(names)} ${names.length > 1 ? 'arrivent' : 'arrive'} du vol ` +
          `${previous.flight.flightNumber} vers ${clock(previous.arrival)}, après le départ de ${clock(leg.departure)}.`,
      ),
    );
  }

  const previous = flight.aircraft && previousLeg(history.get(`aircraft-${flight.aircraft.id}`), leg);
  if (flight.aircraft && previous) {
    const { flightNumber, arrivalAirport } = previous.flight;
    if (arrivalAirport.id !== flight.departureAirport.id) {
      warnings.push(
        warning(
          'WRONG_AIRPORT',
          `${flight.aircraft.registration} se trouve à ${arrivalAirport.city} (${arrivalAirport.iataCode}) après ` +
            `${flightNumber}, mais ce vol part de ${flight.departureAirport.city} (${flight.departureAirport.iataCode}).`,
        ),
      );
    }
    const ground = Math.floor((leg.departure - previous.arrival) / MINUTE);
    if (!late.has(previous) && ground >= 0 && ground < MIN_TURNAROUND_MINUTES) {
      warnings.push(
        warning(
          'SHORT_TURNAROUND',
          `${flight.aircraft.registration} n'a que ${ground} min d'escale après ${flightNumber} ` +
            `(${MIN_TURNAROUND_MINUTES} min conseillées).`,
        ),
      );
    }
  }

  if (leg.start < now.getTime() + CREW_NOTICE_HOURS * HOUR) {
    const missing = [flight.captain ? '' : 'commandant de bord', flight.firstOfficer ? '' : 'copilote'].filter(Boolean);
    if (missing.length) warnings.push(warning('CREW_INCOMPLETE', `Il manque : ${missing.join(' et ')}.`));
  }

  // Le vol attendra son avion et son équipage : son propre retard peut atteindre le vol suivant.
  const ready = Math.max(leg.departure, ...[...late.keys()].map((l) => l.arrival));
  leg.arrival += ready - leg.departure;
  leg.departure = ready;
  return warnings;
}

/** Dernier vol terminé (d'après les horaires prévus) avant celui-ci. Un chevauchement est déjà un conflit. */
function previousLeg(flown: Leg[] | undefined, leg: Leg): Leg | undefined {
  return flown?.filter((l) => l.end <= leg.start && l.start >= leg.start - PREVIOUS_FLIGHT_HOURS * HOUR).at(-1);
}

function warning(code: WarningCode, message: string): Issue {
  return { severity: 'warning', code, label: LABELS[code], message };
}

/** Ex. « 08:05 », à l'heure du navigateur comme tout le planning. */
function clock(time: number): string {
  return new Date(time).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

/** Tous les problèmes de chaque vol, les conflits d'abord. */
export function allIssues(data: PlanningData, now: Date): Map<number, Issue[]> {
  const result = allConflicts(data);
  for (const [id, warnings] of allWarnings(data, now)) {
    result.set(id, [...(result.get(id) ?? []), ...warnings]);
  }
  return result;
}

// --- Choix d'un autre avion ---------------------------------------------------------------------

/**
 * Avertissements qu'apporterait le vol sur cet avion : pour lui, et pour les autres vols de l'avion
 * (ex. une escale devenue trop courte). `current` : avertissements du planning tel qu'il est.
 */
export function moveWarnings(
  flight: Flight,
  aircraft: Aircraft | null,
  data: PlanningData,
  now: Date,
  current: Map<number, Issue[]>,
): Issue[] {
  if (!aircraft) return [];
  const flights = data.flights.map((f) => (f.id === flight.id ? { ...f, aircraft } : f));
  const after = allWarnings({ ...data, flights }, now);
  const result = (after.get(flight.id) ?? []).filter((w) => w.code !== 'CREW_INCOMPLETE');
  for (const other of flights) {
    if (other.id === flight.id || other.aircraft?.id !== aircraft.id) continue;
    const known = new Set(current.get(other.id)?.map((issue) => issue.message));
    for (const issue of after.get(other.id) ?? []) {
      if (!known.has(issue.message)) result.push({ ...issue, message: `${other.flightNumber} : ${issue.message}` });
    }
  }
  return result;
}

/** Vrai si un autre avion peut aider : vol sans avion, en conflit, ou averti pour autre chose que son équipage. */
export function needsAnotherAircraft(flight: Flight, issues: Issue[]): boolean {
  return isMovable(flight) && (!flight.aircraft || issues.some((issue) => issue.code !== 'CREW_INCOMPLETE'));
}

export interface AircraftSuggestion {
  aircraft: Aircraft;
  warnings: Issue[];
}

/**
 * Avions qui peuvent prendre le vol sans enfreindre de règle. D'abord ceux qui n'apportent aucun avertissement,
 * puis ceux du même type que l'avion actuel.
 */
export function suggestAircraft(flight: Flight, data: PlanningData, now: Date, seatsSold: number): AircraftSuggestion[] {
  const current = allWarnings(data, now);
  const currentType = data.aircraft.find((a) => a.id === flight.aircraft?.id)?.aircraftType.id;
  const otherType = (a: Aircraft) => Number(a.aircraftType.id !== currentType);
  return data.aircraft
    .filter((a) => a.id !== flight.aircraft?.id && a.seatCapacity >= seatsSold && !conflictsOn(flight, a, data).length)
    .map((aircraft) => ({ aircraft, warnings: moveWarnings(flight, aircraft, data, now, current) }))
    .sort(
      (a, b) =>
        a.warnings.length - b.warnings.length ||
        otherType(a.aircraft) - otherType(b.aircraft) ||
        a.aircraft.registration.localeCompare(b.aircraft.registration),
    );
}
