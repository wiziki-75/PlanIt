import { CrewRequest, Flight } from '../../core/api/api.models';
import { CREW_REQUEST_TYPE } from '../../shared/labels';
import { isoDay, startOfDay } from '../flights/flight-filters';
import { ABSENCE_TYPES } from '../flights/flight.rules';
import { periodOf, shiftDay } from '../planning/planning.rules';

/**
 * Planning personnel du pilote (PLANIT-9), sans dépendance à Angular : semaine ou mois, avec ses vols et ses
 * absences. Les jours sont ceux du navigateur, comme dans le planning de l'équipe ; un vol est rangé au jour
 * de son départ.
 */

export type MyPlanningView = 'week' | 'month';

export interface CalendarPeriod {
  /** Jours affichés (AAAA-MM-JJ) : 7 pour une semaine, des semaines complètes du lundi au dimanche pour un mois. */
  days: string[];
  /** Instants en millisecondes : minuit du premier jour et minuit après le dernier. */
  start: number;
  end: number;
}

export interface Absence {
  request: CrewRequest;
  /** Ex. « Congé », « Congé (en attente) ». */
  label: string;
  pending: boolean;
}

export interface CalendarDay {
  day: string;
  /** Faux pour les jours des mois voisins qui complètent la grille du mois. */
  inPeriod: boolean;
  today: boolean;
  weekend: boolean;
  /** Vols qui partent ce jour-là, dans l'ordre des départs (annulés compris). */
  flights: Flight[];
  absence: Absence | null;
}

/** Semaine du lundi au dimanche qui contient `day`, ou mois de `day` complété en semaines entières. */
export function calendarPeriod(day: string, view: MyPlanningView): CalendarPeriod {
  if (view === 'week') return periodOf(day, 'week');
  const first = `${day.slice(0, 8)}01`;
  const last = shiftDay(shiftMonth(first, 1), -1);
  const start = periodOf(first, 'week').days[0];
  const end = periodOf(last, 'week').days[6];
  const days: string[] = [];
  for (let d = start; d <= end; d = shiftDay(d, 1)) days.push(d);
  return { days, start: startOfDay(start)!.getTime(), end: startOfDay(end, 1)!.getTime() };
}

/** Jours de la période avec les vols et les absences (acceptées ou en attente) du pilote. */
export function calendarDays(
  day: string,
  view: MyPlanningView,
  flights: Flight[],
  requests: CrewRequest[],
  now: Date = new Date(),
): CalendarDay[] {
  const today = isoDay(now);
  const month = day.slice(0, 7);
  const byDay = new Map<string, Flight[]>();
  for (const flight of [...flights].sort((a, b) => Date.parse(a.scheduledDeparture) - Date.parse(b.scheduledDeparture))) {
    const key = isoDay(new Date(flight.scheduledDeparture));
    byDay.set(key, [...(byDay.get(key) ?? []), flight]);
  }
  const absences = requests.filter(
    (r) => ABSENCE_TYPES.includes(r.type) && (r.status === 'APPROVED' || r.status === 'PENDING') && r.startDate && r.endDate,
  );

  return calendarPeriod(day, view).days.map((d) => {
    const weekday = startOfDay(d)!.getDay();
    return {
      day: d,
      inPeriod: view === 'week' || d.startsWith(month),
      today: d === today,
      weekend: weekday === 0 || weekday === 6,
      flights: byDay.get(d) ?? [],
      absence: absenceOn(d, absences),
    };
  });
}

/** Absence du jour ; une absence acceptée l'emporte sur une demande en attente. */
function absenceOn(day: string, absences: CrewRequest[]): Absence | null {
  const matching = absences.filter((r) => r.startDate! <= day && day <= r.endDate!);
  const request = matching.find((r) => r.status === 'APPROVED') ?? matching[0];
  if (!request) return null;
  const pending = request.status === 'PENDING';
  return { request, pending, label: CREW_REQUEST_TYPE[request.type] + (pending ? ' (en attente)' : '') };
}

/** Semaine ou mois précédent (`step` = -1) ou suivant (1). Pour un mois, renvoie son premier jour. */
export function shiftPeriod(day: string, view: MyPlanningView, step: number): string {
  return view === 'week' ? shiftDay(day, 7 * step) : shiftMonth(`${day.slice(0, 8)}01`, step);
}

function shiftMonth(firstOfMonth: string, months: number): string {
  const [year, month] = firstOfMonth.split('-').map(Number);
  return isoDay(new Date(year, month - 1 + months, 1));
}

/** Ex. « Semaine du 11 au 17 janvier 2027 », « Semaine du 28 déc. 2026 au 3 janv. 2027 », « Janvier 2027 ». */
export function periodTitle(day: string, view: MyPlanningView): string {
  if (view === 'month') {
    const label = startOfDay(day)!.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    return label.charAt(0).toUpperCase() + label.slice(1);
  }
  const { days } = periodOf(day, 'week');
  const first = startOfDay(days[0])!;
  const last = startOfDay(days[6])!;
  if (first.getFullYear() !== last.getFullYear()) {
    const short = { day: 'numeric', month: 'short', year: 'numeric' } as const;
    return `Semaine du ${first.toLocaleDateString('fr-FR', short)} au ${last.toLocaleDateString('fr-FR', short)}`;
  }
  const from =
    first.getMonth() === last.getMonth()
      ? String(first.getDate())
      : first.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  return `Semaine du ${from} au ${last.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`;
}

/** Ex. « lundi 11 janvier ». */
export function dayTitle(day: string): string {
  return startOfDay(day)!.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}
