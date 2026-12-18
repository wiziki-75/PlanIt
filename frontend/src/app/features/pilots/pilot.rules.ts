import { Pilot, PilotRank } from '../../core/api/api.models';
import { MedicalStatus, medicalStatus } from '../profile/profile.rules';

/** Filtres de la liste des pilotes. Une valeur vide veut dire « tous ». */
export interface PilotFilters {
  search: string;
  rank: PilotRank | null;
  qualificationId: number | null;
  /** 'active' : en activité, 'inactive' : désactivés, 'all' : tous. */
  status: 'active' | 'inactive' | 'all';
}

export const DEFAULT_PILOT_FILTERS: PilotFilters = { search: '', rank: null, qualificationId: null, status: 'active' };

/** Recherche (nom, licence ou e-mail) et filtres de la liste. */
export function filterPilots(pilots: Pilot[], filters: PilotFilters): Pilot[] {
  const search = filters.search.trim().toLowerCase();
  return pilots.filter(
    (p) =>
      (!search ||
        `${p.firstName} ${p.lastName} ${p.lastName} ${p.firstName}`.toLowerCase().includes(search) ||
        p.licenseNumber.toLowerCase().includes(search) ||
        p.email.toLowerCase().includes(search)) &&
      (filters.rank === null || p.rank === filters.rank) &&
      (filters.qualificationId === null || p.qualifications.some((q) => q.id === filters.qualificationId)) &&
      (filters.status === 'all' || p.active === (filters.status === 'active')),
  );
}

/** État de la visite médicale d'un pilote (une date absente est traitée comme expirée). */
export function pilotMedicalStatus(pilot: Pilot, today: Date = new Date()): MedicalStatus {
  return pilot.medicalExpiryDate ? medicalStatus(pilot.medicalExpiryDate, today) : 'EXPIRED';
}

/** Valideur de formulaire : la visite médicale doit se terminer après la date du jour. */
export function isFuture(isoDate: string, today: Date = new Date()): boolean {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).getTime() >= new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
}
