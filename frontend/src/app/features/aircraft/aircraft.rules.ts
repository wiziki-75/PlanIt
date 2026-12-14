import { AbstractControl, ValidationErrors } from '@angular/forms';
import { Aircraft, AircraftStatus, Flight } from '../../core/api/api.models';

/** Filtres de la liste des avions. Une valeur vide veut dire « tous ». */
export interface AircraftFilters {
  search: string;
  typeId: number | null;
  status: AircraftStatus | null;
  /** 'active' : dans la flotte, 'inactive' : désactivés, 'all' : tous. */
  fleet: 'active' | 'inactive' | 'all';
}

export type AircraftSortColumn = 'registration' | 'model' | 'seatCapacity' | 'flightHours' | 'status';

export interface AircraftSort {
  column: AircraftSortColumn;
  direction: 'asc' | 'desc' | '';
}

export const DEFAULT_FILTERS: AircraftFilters = { search: '', typeId: null, status: null, fleet: 'active' };

/** Recherche (immatriculation ou modèle) et filtres de la liste. */
export function filterAircraft(fleet: Aircraft[], filters: AircraftFilters): Aircraft[] {
  const search = filters.search.trim().toLowerCase();
  return fleet.filter(
    (a) =>
      (!search ||
        a.registration.toLowerCase().includes(search) ||
        `${a.manufacturer} ${a.model}`.toLowerCase().includes(search)) &&
      (filters.typeId === null || a.aircraftType.id === filters.typeId) &&
      (filters.status === null || a.status === filters.status) &&
      (filters.fleet === 'all' || a.active === (filters.fleet === 'active')),
  );
}

/** Tri de la liste ; sans direction, l'ordre de l'API (par immatriculation) est gardé. */
export function sortAircraft(fleet: Aircraft[], sort: AircraftSort): Aircraft[] {
  if (!sort.direction) return fleet;
  const value = (a: Aircraft): string | number => {
    switch (sort.column) {
      case 'model':
        return `${a.manufacturer} ${a.model}`;
      case 'seatCapacity':
        return a.seatCapacity;
      case 'flightHours':
        return Number(a.flightHours);
      default:
        return a[sort.column];
    }
  };
  const factor = sort.direction === 'asc' ? 1 : -1;
  return [...fleet].sort((a, b) => {
    const [x, y] = [value(a), value(b)];
    const result = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
    return result * factor;
  });
}

/** Vols à venir d'un avion : départ dans le futur et non annulés. */
export function upcomingFlights(flights: Flight[], now: Date = new Date()): Flight[] {
  return flights
    .filter((f) => f.status !== 'CANCELLED' && new Date(f.scheduledDeparture).getTime() >= now.getTime())
    .sort((a, b) => a.scheduledDeparture.localeCompare(b.scheduledDeparture));
}

/** Valideur de formulaire : la date de fin doit être strictement postérieure à la date de début. */
export function endAfterStart(startKey: string, endKey: string) {
  return (group: AbstractControl): ValidationErrors | null => {
    const start = group.get(startKey)?.value as string | null;
    const end = group.get(endKey)?.value as string | null;
    if (!start || !end) return null;
    return new Date(end).getTime() > new Date(start).getTime() ? null : { endBeforeStart: true };
  };
}
