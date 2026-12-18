import { FlightFilters, FlightStatus } from '../../core/api/api.models';

/**
 * Filtres de la liste des vols, tels que saisis. Une valeur vide veut dire « tous ».
 * La période porte sur la date de départ, en jours du navigateur (AAAA-MM-JJ, bornes incluses).
 */
export interface FlightListFilters {
  from: string;
  to: string;
  status: FlightStatus | null;
  aircraftId: number | null;
  airportId: number | null;
}

/** Par défaut : les vols à venir, à partir d'aujourd'hui. */
export function defaultFlightFilters(today: Date = new Date()): FlightListFilters {
  return { from: isoDay(today), to: '', status: null, aircraftId: null, airportId: null };
}

/** Vrai si les filtres sont ceux par défaut : une liste vide veut alors dire « aucun vol », pas « aucun résultat ». */
export function isDefaultFlightFilters(filters: FlightListFilters, today: Date = new Date()): boolean {
  const defaults = defaultFlightFilters(today);
  return (Object.keys(defaults) as (keyof FlightListFilters)[]).every((key) => filters[key] === defaults[key]);
}

/**
 * Filtres envoyés à l'API (GET /api/flights) : la période devient deux instants,
 * du début du jour `from` au début du lendemain de `to` (exclu).
 */
export function toApiFilters(filters: FlightListFilters): FlightFilters {
  const result: FlightFilters = {};
  const from = startOfDay(filters.from);
  const to = startOfDay(filters.to, 1);
  if (from) result.from = from.toISOString();
  if (to) result.to = to.toISOString();
  if (filters.status) result.status = filters.status;
  if (filters.aircraftId !== null) result.aircraftId = filters.aircraftId;
  if (filters.airportId !== null) result.airportId = filters.airportId;
  return result;
}

/** Vrai si la période est inversée (fin avant début) : l'API ne renverrait rien. */
export function isPeriodInverted(filters: FlightListFilters): boolean {
  return !!filters.from && !!filters.to && filters.to < filters.from;
}

/** Date AAAA-MM-JJ du jour, dans le fuseau du navigateur. */
export function isoDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Minuit (heure du navigateur) du jour AAAA-MM-JJ, décalé de `days` jours. Null si la date est vide ou invalide. */
export function startOfDay(isoDate: string, days = 0): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  return new Date(year, month - 1, day + days);
}
