import { Aircraft, CrewRequest, CrewRequestType, Flight, FlightStatus, Maintenance, MaintenanceStatus, Pilot } from '../../core/api/api.models';
import { CREW_REQUEST_TYPE } from '../../shared/labels';
import { formatInZone, localDate } from '../../shared/zoned-time';

/**
 * Règles d'affectation d'un vol (PLANIT-6), réutilisées par le planning (PLANIT-7).
 *
 * Fonctions pures : elles reçoivent le vol en préparation et le contexte (vols, maintenances, demandes)
 * et renvoient TOUS les conflits, avec une raison en français. Elles reproduisent les contrôles de
 * FlightService côté API, qui reste le dernier filet de sécurité (il ne renvoie que le premier conflit).
 */

export type ConflictCode =
  | 'SAME_AIRPORT'
  | 'ARRIVAL_NOT_AFTER_DEPARTURE'
  | 'DUPLICATE_FLIGHT_NUMBER'
  | 'SAME_PILOT'
  | 'AIRCRAFT_INACTIVE'
  | 'AIRCRAFT_IN_MAINTENANCE'
  | 'AIRCRAFT_BUSY'
  | 'PILOT_INACTIVE'
  | 'CAPTAIN_RANK'
  | 'NOT_QUALIFIED'
  | 'MEDICAL_EXPIRED'
  | 'PILOT_ON_LEAVE'
  | 'PILOT_BUSY';

/** Champ du formulaire concerné par le conflit, pour afficher l'erreur au bon endroit. */
export type ConflictTarget = 'schedule' | 'aircraft' | 'captain' | 'firstOfficer';

export interface Conflict {
  code: ConflictCode;
  target: ConflictTarget;
  /** Raison lisible, ex. « Claire Martin est en congé du 20/12/2026 au 22/12/2026. » */
  message: string;
}

export type CrewRole = 'captain' | 'firstOfficer';

/** Aéroport tel que les règles en ont besoin : son fuseau sert à calculer les dates locales du vol. */
export interface RuleAirport {
  id: number;
  iataCode: string;
  timezone: string;
}

/** Créneau d'un vol : instants ISO en UTC et aéroports (pour les dates locales). */
export interface FlightSlot {
  scheduledDeparture: string;
  scheduledArrival: string;
  departureAirport: RuleAirport | null;
  arrivalAirport: RuleAirport | null;
}

/** Vol en cours de création ou de modification. */
export interface FlightDraft extends FlightSlot {
  /** Vol modifié : il est ignoré dans les chevauchements. Absent pour une création. */
  id?: number | null;
  flightNumber?: string;
  aircraft: Aircraft | null;
  captain: Pilot | null;
  firstOfficer: Pilot | null;
  /** SCHEDULED par défaut. Un vol annulé n'est pas contrôlé sur ses ressources. */
  status?: FlightStatus;
}

/** Données déjà planifiées autour du vol. Il suffit de charger la période concernée. */
export interface PlanningContext {
  flights: Flight[];
  maintenances: Maintenance[];
  crewRequests: CrewRequest[];
}

/** Maintenances qui immobilisent l'avion (comme MaintenanceStatus.BLOCKING côté API). */
export const BLOCKING_MAINTENANCE: readonly MaintenanceStatus[] = ['PLANNED', 'IN_PROGRESS'];

/** Demandes qui rendent un pilote absent une fois acceptées (comme CrewRequestType.ABSENCES côté API). */
export const ABSENCE_TYPES: readonly CrewRequestType[] = ['LEAVE', 'SICK_LEAVE', 'UNAVAILABILITY'];

/** Tous les conflits du vol. Un vol annulé ne bloque ni avion ni équipage : seules les règles de base restent. */
export function flightConflicts(draft: FlightDraft, context: PlanningContext): Conflict[] {
  const conflicts = [...scheduleConflicts(draft, context.flights)];
  if (draft.captain && draft.firstOfficer && draft.captain.id === draft.firstOfficer.id) {
    conflicts.push({
      code: 'SAME_PILOT',
      target: 'firstOfficer',
      message: 'Le commandant et le copilote doivent être deux pilotes différents.',
    });
  }
  if (draft.captain && draft.captain.rank !== 'CAPTAIN') {
    conflicts.push(captainRankConflict(draft.captain));
  }

  if (draft.status === 'CANCELLED' || !isValidSlot(draft)) {
    return conflicts;
  }
  if (draft.aircraft) {
    conflicts.push(...aircraftConflicts(draft.aircraft, draft, context, draft.id));
  }
  for (const role of ['captain', 'firstOfficer'] as const) {
    const pilot = draft[role];
    if (pilot) {
      // Le grade est déjà contrôlé plus haut, même pour un vol annulé.
      const found = pilotConflicts(pilot, role, draft, draft.aircraft, context, draft.id);
      conflicts.push(...found.filter((c) => c.code !== 'CAPTAIN_RANK'));
    }
  }
  return conflicts;
}

/** Aéroports différents, arrivée après le départ et numéro de vol libre à cette heure. */
export function scheduleConflicts(draft: FlightDraft, flights: Flight[] = []): Conflict[] {
  const conflicts: Conflict[] = [];
  const { departureAirport: from, arrivalAirport: to } = draft;
  if (from && to && from.id === to.id) {
    conflicts.push({
      code: 'SAME_AIRPORT',
      target: 'schedule',
      message: "L'aéroport d'arrivée doit être différent de l'aéroport de départ.",
    });
  }
  const start = time(draft.scheduledDeparture);
  const end = time(draft.scheduledArrival);
  if (start !== null && end !== null && end <= start) {
    conflicts.push({
      code: 'ARRIVAL_NOT_AFTER_DEPARTURE',
      target: 'schedule',
      message: "L'arrivée doit être après le départ.",
    });
  }
  const number = draft.flightNumber?.trim();
  if (number && start !== null) {
    const duplicate = flights.find(
      (f) => f.id !== draft.id && f.flightNumber === number && time(f.scheduledDeparture) === start,
    );
    if (duplicate) {
      conflicts.push({
        code: 'DUPLICATE_FLIGHT_NUMBER',
        target: 'schedule',
        message: `Le vol ${number} existe déjà à cette heure de départ.`,
      });
    }
  }
  return conflicts;
}

/**
 * Conflits de l'avion sur le créneau : hors service, en maintenance ou déjà affecté à un autre vol.
 * `excludedFlightId` : le vol modifié, qui ne doit pas entrer en conflit avec lui-même.
 */
export function aircraftConflicts(
  aircraft: Aircraft,
  slot: FlightSlot,
  context: PlanningContext,
  excludedFlightId?: number | null,
): Conflict[] {
  const conflicts: Conflict[] = [];
  const name = aircraft.registration;
  if (!aircraft.active) {
    conflicts.push({ code: 'AIRCRAFT_INACTIVE', target: 'aircraft', message: `${name} est hors service.` });
  }
  const maintenance = context.maintenances.find(
    (m) =>
      m.aircraft.id === aircraft.id &&
      BLOCKING_MAINTENANCE.includes(m.status) &&
      overlaps(m.startAt, m.endAt, slot.scheduledDeparture, slot.scheduledArrival),
  );
  if (maintenance) {
    conflicts.push({
      code: 'AIRCRAFT_IN_MAINTENANCE',
      target: 'aircraft',
      message: `${name} est en maintenance sur ce créneau (${maintenancePeriod(maintenance, slot.departureAirport?.timezone)}).`,
    });
  }
  const busy = activeFlights(context.flights, excludedFlightId).find(
    (f) => f.aircraft?.id === aircraft.id && overlaps(f.scheduledDeparture, f.scheduledArrival, slot.scheduledDeparture, slot.scheduledArrival),
  );
  if (busy) {
    conflicts.push({
      code: 'AIRCRAFT_BUSY',
      target: 'aircraft',
      message: `${name} est déjà affecté au vol ${describeFlight(busy)} sur ce créneau.`,
    });
  }
  return conflicts;
}

/**
 * Conflits d'un pilote dans un rôle : désactivé, grade, qualification sur le type d'avion,
 * visite médicale à la date d'arrivée (heure locale), absence acceptée, autre vol sur le créneau.
 */
export function pilotConflicts(
  pilot: Pilot,
  role: CrewRole,
  slot: FlightSlot,
  aircraft: Aircraft | null,
  context: PlanningContext,
  excludedFlightId?: number | null,
): Conflict[] {
  const conflicts: Conflict[] = [];
  const name = pilotName(pilot);
  if (!pilot.active) {
    conflicts.push({ code: 'PILOT_INACTIVE', target: role, message: `${name} est désactivé.` });
  }
  if (role === 'captain' && pilot.rank !== 'CAPTAIN') {
    conflicts.push(captainRankConflict(pilot));
  }
  if (aircraft && !pilot.qualifications.some((q) => q.id === aircraft.aircraftType.id)) {
    conflicts.push({
      code: 'NOT_QUALIFIED',
      target: role,
      message: `${name} n'est pas qualifié sur ${aircraft.aircraftType.name}.`,
    });
  }

  // Comme l'API : dates locales de départ et d'arrivée, dans le fuseau de chaque aéroport.
  const departureDate = localDate(slot.scheduledDeparture, slot.departureAirport?.timezone);
  const arrivalDate = localDate(slot.scheduledArrival, slot.arrivalAirport?.timezone);
  if (arrivalDate && !(pilot.medicalExpiryDate && pilot.medicalExpiryDate >= arrivalDate)) {
    conflicts.push({
      code: 'MEDICAL_EXPIRED',
      target: role,
      message: pilot.medicalExpiryDate
        ? `La visite médicale de ${name} expire le ${formatDate(pilot.medicalExpiryDate)}, avant le vol du ${formatDate(arrivalDate)}.`
        : `${name} n'a pas de visite médicale enregistrée.`,
    });
  }
  if (departureDate && arrivalDate) {
    const absence = context.crewRequests.find(
      (r) =>
        r.pilot.id === pilot.id &&
        r.status === 'APPROVED' &&
        ABSENCE_TYPES.includes(r.type) &&
        !!r.startDate &&
        !!r.endDate &&
        r.startDate <= arrivalDate &&
        r.endDate >= departureDate,
    );
    if (absence) {
      conflicts.push({
        code: 'PILOT_ON_LEAVE',
        target: role,
        message: `${name} est absent (${CREW_REQUEST_TYPE[absence.type].toLowerCase()}) du ${formatDate(absence.startDate!)} au ${formatDate(absence.endDate!)}.`,
      });
    }
  }

  const busy = activeFlights(context.flights, excludedFlightId).find(
    (f) =>
      (f.captain?.id === pilot.id || f.firstOfficer?.id === pilot.id) &&
      overlaps(f.scheduledDeparture, f.scheduledArrival, slot.scheduledDeparture, slot.scheduledArrival),
  );
  if (busy) {
    conflicts.push({
      code: 'PILOT_BUSY',
      target: role,
      message: `${name} est déjà affecté au vol ${describeFlight(busy)} sur ce créneau.`,
    });
  }
  return conflicts;
}

/** Vrai si le créneau est complet et cohérent : sinon les chevauchements n'ont pas de sens. */
export function isValidSlot(slot: FlightSlot): boolean {
  const start = time(slot.scheduledDeparture);
  const end = time(slot.scheduledArrival);
  return start !== null && end !== null && end > start;
}

/** Statuts où le vol n'est pas encore parti : seuls ceux-là peuvent être annulés. */
export const CANCELLABLE_STATUSES: readonly FlightStatus[] = ['SCHEDULED', 'DELAYED', 'BOARDING'];

/** Un vol peut être annulé tant qu'il n'est ni parti, ni arrivé, ni déjà annulé. */
export function isCancellable(flight: Pick<Flight, 'status'>): boolean {
  return CANCELLABLE_STATUSES.includes(flight.status);
}

/**
 * Ressources libérées par l'annulation, pour prévenir avant de confirmer.
 * Ex. « F-PLA1 », « Claire Martin (commandant) », « Hugo Bernard (copilote) ».
 */
export function releasedResources(flight: Flight): string[] {
  const resources: string[] = [];
  if (flight.aircraft) resources.push(`Avion ${flight.aircraft.registration}`);
  if (flight.captain) resources.push(`${flight.captain.fullName} (commandant de bord)`);
  if (flight.firstOfficer) resources.push(`${flight.firstOfficer.fullName} (copilote)`);
  return resources;
}

/** Durée lisible entre deux instants, ex. « 1 h 30 », « 45 min », « 8 h ». Null si le créneau est invalide. */
export function flightDuration(departure: string, arrival: string): string | null {
  const start = time(departure);
  const end = time(arrival);
  if (start === null || end === null || end <= start) return null;
  const minutes = Math.round((end - start) / 60_000);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${String(rest).padStart(2, '0')}` : `${hours} h`;
}

/** Deux intervalles [début, fin[ se chevauchent (même règle que les requêtes de l'API). */
export function overlaps(startA: string, endA: string, startB: string, endB: string): boolean {
  return Date.parse(startA) < Date.parse(endB) && Date.parse(endA) > Date.parse(startB);
}

/** Vols qui occupent encore leurs ressources : les vols annulés libèrent avion et équipage. */
function activeFlights(flights: Flight[], excludedFlightId?: number | null): Flight[] {
  return flights.filter((f) => f.status !== 'CANCELLED' && f.id !== excludedFlightId);
}

function captainRankConflict(pilot: Pilot): Conflict {
  return {
    code: 'CAPTAIN_RANK',
    target: 'captain',
    message: `${pilotName(pilot)} n'a pas le grade de commandant de bord.`,
  };
}

function pilotName(pilot: Pilot): string {
  return `${pilot.firstName} ${pilot.lastName}`;
}

/** Ex. « PL101 (CDG → NCE) ». */
function describeFlight(flight: Flight): string {
  return `${flight.flightNumber} (${flight.departureAirport.iataCode} → ${flight.arrivalAirport.iataCode})`;
}

function time(instant: string | null | undefined): number | null {
  if (!instant) return null;
  const value = Date.parse(instant);
  return Number.isNaN(value) ? null : value;
}

/** AAAA-MM-JJ → JJ/MM/AAAA. */
function formatDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

/** Période d'une maintenance à l'heure locale de l'aéroport de départ, ex. « 20/12/2026 07:00 → 20/12/2026 13:00 (UTC+1) ». */
function maintenancePeriod(maintenance: Maintenance, timeZone = 'UTC'): string {
  return `${formatInZone(maintenance.startAt, timeZone, 'datetime')} → ${formatInZone(maintenance.endAt, timeZone, 'datetime', true)}`;
}
