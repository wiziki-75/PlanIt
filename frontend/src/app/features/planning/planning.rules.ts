import { Aircraft, Flight, Maintenance } from '../../core/api/api.models';
import { isoDay, startOfDay } from '../flights/flight-filters';
import { BLOCKING_MAINTENANCE } from '../flights/flight.rules';
import { Issue, PREVIOUS_FLIGHT_HOURS, PlanningData, isMovable } from './planning.issues';

/**
 * Calculs du planning (PLANIT-7), sans dépendance à Angular : période affichée, placement des blocs, filtres
 * et indicateurs du jour. Les jours sont ceux du navigateur, comme dans la liste des vols.
 */

export type PlanningView = 'day' | 'week';

// --- Période ------------------------------------------------------------------------------------

export interface Period {
  /** Jours affichés (AAAA-MM-JJ). */
  days: string[];
  /** Instants en millisecondes : minuit du premier jour et minuit après le dernier. */
  start: number;
  end: number;
}

/** Jour affiché, ou semaine du lundi au dimanche qui le contient. */
export function periodOf(day: string, view: PlanningView): Period {
  const monday = shiftDay(day, -((startOfDay(day)!.getDay() + 6) % 7));
  const days = view === 'day' ? [day] : Array.from({ length: 7 }, (_, i) => shiftDay(monday, i));
  return { days, start: startOfDay(days[0])!.getTime(), end: startOfDay(days.at(-1)!, 1)!.getTime() };
}

export function shiftDay(day: string, days: number): string {
  return isoDay(startOfDay(day, days)!);
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/**
 * Période à charger, plus large que la période affichée : un vol parti la veille peut encore être en l'air,
 * un vol du bord peut être en conflit avec un vol hors de la période, et les avertissements comparent
 * chaque vol au précédent.
 */
export function loadWindow(period: Period): { from: string; to: string } {
  return {
    from: new Date(period.start - PREVIOUS_FLIGHT_HOURS * HOUR_MS - DAY_MS).toISOString(),
    to: new Date(period.end + DAY_MS).toISOString(),
  };
}

// --- Filtres ------------------------------------------------------------------------------------

export interface PlanningFilters {
  typeId: number | null;
  /** Départ ou arrivée. */
  airportId: number | null;
  /** Seulement les vols en conflit, sans avion ou à surveiller. */
  problemsOnly: boolean;
}

export const NO_FILTERS: PlanningFilters = { typeId: null, airportId: null, problemsOnly: false };

function matchesFilters(flight: Flight, issues: Issue[], { airportId, problemsOnly }: PlanningFilters): boolean {
  const airports = [flight.departureAirport.id, flight.arrivalAirport.id];
  return (airportId === null || airports.includes(airportId)) && (!problemsOnly || !flight.aircraft || issues.length > 0);
}

// --- Placement des blocs ------------------------------------------------------------------------

/** Largeur minimale d'un bloc, pour que son libellé reste lisible même pour un vol court vu à la semaine. */
export const BLOCK_WIDTH = 108;
/** Un bloc qui a un problème est plus large : il affiche aussi la raison. */
export const ISSUE_WIDTH = 148;

interface BlockBase {
  key: string;
  /** Position du bloc en pixels depuis le début de la période. */
  left: number;
  width: number;
  /** Ligne dans la rangée : deux blocs qui se recouvrent sont empilés, jamais cachés l'un par l'autre. */
  lane: number;
  /** Durée exacte, en pixels dans le bloc : celui-ci peut être plus large que la durée du vol. */
  bar: { left: number; width: number; delay: number };
  /** Écarté par les filtres : affiché en pâle, pour qu'un avion occupé ne paraisse jamais libre. */
  dimmed: boolean;
}

export interface FlightBlock extends BlockBase {
  kind: 'flight';
  flight: Flight;
  issues: Issue[];
  movable: boolean;
}

export interface MaintenanceBlock extends BlockBase {
  kind: 'maintenance';
  maintenance: Maintenance;
}

export type Block = FlightBlock | MaintenanceBlock;

export interface PlanningRow {
  /** Null pour la zone « à affecter ». */
  aircraft: Aircraft | null;
  blocks: Block[];
  lanes: number;
}

/** Vol présent dans [start, end[ : du départ prévu à l'arrivée estimée (retard compris). */
function isFlightIn(flight: Flight, start: number, end: number): boolean {
  return Date.parse(flight.scheduledDeparture) < end && Date.parse(flight.estimatedArrival) > start;
}

function isMaintenanceIn(maintenance: Maintenance, start: number, end: number): boolean {
  return Date.parse(maintenance.startAt) < end && Date.parse(maintenance.endAt) > start;
}

/**
 * Rangées du planning : d'abord la zone « à affecter » (vols sans avion, sauf les vols annulés),
 * puis une rangée par avion de la flotte. Un avion désactivé n'apparaît que s'il a encore un bloc sur la période.
 * Les filtres retirent les avions d'un autre type et ceux dont aucun vol ne correspond.
 */
export function planningRows(
  data: PlanningData,
  issues: Map<number, Issue[]>,
  period: Period,
  width: number,
  filters: PlanningFilters = NO_FILTERS,
): PlanningRow[] {
  const filtersFlights = filters.airportId !== null || filters.problemsOnly;
  const blocksByAircraft = new Map<number | null, Block[]>();
  const add = (aircraftId: number | null, block: Block) => {
    const blocks = blocksByAircraft.get(aircraftId);
    if (blocks) blocks.push(block);
    else blocksByAircraft.set(aircraftId, [block]);
  };

  for (const maintenance of data.maintenances) {
    if (!isMaintenanceIn(maintenance, period.start, period.end)) continue;
    const [start, end] = [Date.parse(maintenance.startAt), Date.parse(maintenance.endAt)];
    add(maintenance.aircraft.id, {
      kind: 'maintenance',
      key: `m${maintenance.id}`,
      maintenance,
      dimmed: filtersFlights,
      ...place(start, end, end, BLOCK_WIDTH, period, width),
    });
  }
  for (const flight of data.flights) {
    if (!isFlightIn(flight, period.start, period.end)) continue;
    if (!flight.aircraft && flight.status === 'CANCELLED') continue;
    const flightIssues = issues.get(flight.id) ?? [];
    add(flight.aircraft?.id ?? null, {
      kind: 'flight',
      key: `f${flight.id}`,
      flight,
      issues: flightIssues,
      movable: isMovable(flight),
      dimmed: !matchesFilters(flight, flightIssues, filters),
      ...place(
        Date.parse(flight.scheduledDeparture),
        Date.parse(flight.scheduledArrival),
        Date.parse(flight.estimatedArrival),
        flightIssues.length ? ISSUE_WIDTH : BLOCK_WIDTH,
        period,
        width,
      ),
    });
  }

  const row = (aircraft: Aircraft | null): PlanningRow => {
    const blocks = blocksByAircraft.get(aircraft?.id ?? null) ?? [];
    return { aircraft, blocks, lanes: stack(blocks) };
  };
  const isShown = (a: Aircraft) => {
    const blocks = blocksByAircraft.get(a.id) ?? [];
    return (
      (a.active || blocks.length > 0) &&
      (filters.typeId === null || a.aircraftType.id === filters.typeId) &&
      (!filtersFlights || blocks.some((block) => !block.dimmed))
    );
  };
  return [row(null), ...data.aircraft.filter(isShown).map(row)];
}

/** Position d'un créneau ; `delayedEnd` prolonge la barre de durée en cas de retard. */
function place(
  start: number,
  end: number,
  delayedEnd: number,
  minWidth: number,
  period: Period,
  width: number,
): Omit<BlockBase, 'key' | 'dimmed'> {
  const x = (time: number) => positionOf(time, period, width);
  const [from, to, delayedTo] = [x(start), x(end), x(delayedEnd)];
  const blockWidth = Math.min(width, Math.max(minWidth, delayedTo - from));
  // Un bloc élargi ne dépasse pas la fin du planning : il est décalé vers la gauche.
  const left = Math.min(from, width - blockWidth);
  return {
    left,
    width: blockWidth,
    lane: 0,
    bar: { left: from - left, width: to - from, delay: delayedTo - to },
  };
}

/** Position en pixels d'un instant, ramenée aux bords de la période. */
export function positionOf(time: number, period: Period, width: number): number {
  const ratio = (time - period.start) / (period.end - period.start);
  return Math.min(1, Math.max(0, ratio)) * width;
}

/** Espace laissé entre deux blocs d'une même ligne. */
const GAP = 2;

/** Donne à chaque bloc la première ligne libre. Renvoie le nombre de lignes (au moins une). */
function stack(blocks: Block[]): number {
  const ends: number[] = [];
  blocks.sort((a, b) => a.left - b.left);
  for (const block of blocks) {
    const free = ends.findIndex((end) => end <= block.left);
    block.lane = free === -1 ? ends.length : free;
    ends[block.lane] = block.left + block.width + GAP;
  }
  return Math.max(1, ends.length);
}

// --- Indicateurs du jour ------------------------------------------------------------------------

/** Du plus urgent au moins urgent. */
const ALERT_KINDS = ['conflict', 'unassigned', 'warning'] as const;

export interface Alert {
  flight: Flight;
  kind: (typeof ALERT_KINDS)[number];
  reasons: string[];
}

export interface DayIndicators {
  /** Vols non annulés présents ce jour-là, c'est-à-dire les blocs de la vue « jour ». */
  flights: number;
  /** Parmi eux, ceux partis la veille. */
  startedBefore: number;
  cancelled: number;
  delayed: number;
  /** Plus grand retard du jour, en minutes. */
  maxDelay: number;
  /** Avions de la flotte sans maintenance ce jour-là. */
  available: number;
  fleet: number;
  /** Vols en conflit, sans avion ou à surveiller, les plus urgents d'abord. */
  alerts: Alert[];
}

/** Indicateurs d'un jour, calculés sur les mêmes données que le planning. */
export function dayIndicators(
  data: PlanningData,
  issues: Map<number, Issue[]>,
  day: string,
  now: Date = new Date(),
): DayIndicators {
  const { start, end } = periodOf(day, 'day');
  const present = data.flights.filter((f) => isFlightIn(f, start, end));
  const flights = present.filter((f) => f.status !== 'CANCELLED');
  const delayed = flights.filter((f) => f.status === 'DELAYED' || f.delayMinutes > 0);

  const fleet = data.aircraft.filter((a) => a.active);
  const grounded = new Set(
    data.maintenances
      .filter((m) => BLOCKING_MAINTENANCE.includes(m.status) && isMaintenanceIn(m, start, end))
      .map((m) => m.aircraft.id),
  );
  // Aujourd'hui, l'API connaît aussi les maintenances en cours qui ont dépassé leur fin prévue.
  const isToday = day === isoDay(now);
  const available = fleet.filter((a) => !grounded.has(a.id) && !(isToday && a.status === 'IN_MAINTENANCE'));

  const alerts: Alert[] = [];
  for (const flight of flights) {
    const flightIssues = issues.get(flight.id) ?? [];
    const reasons = flightIssues.map((issue) => issue.message);
    if (!flight.aircraft) reasons.unshift('Aucun avion affecté.');
    if (!reasons.length) continue;
    const inConflict = flightIssues.some((issue) => issue.severity === 'conflict');
    alerts.push({ flight, reasons, kind: inConflict ? 'conflict' : flight.aircraft ? 'warning' : 'unassigned' });
  }
  alerts.sort((a, b) => ALERT_KINDS.indexOf(a.kind) - ALERT_KINDS.indexOf(b.kind));

  return {
    flights: flights.length,
    startedBefore: flights.filter((f) => Date.parse(f.scheduledDeparture) < start).length,
    cancelled: present.length - flights.length,
    delayed: delayed.length,
    maxDelay: Math.max(0, ...delayed.map((f) => f.delayMinutes)),
    available: available.length,
    fleet: fleet.length,
    alerts,
  };
}
