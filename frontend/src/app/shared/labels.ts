import {
  AircraftStatus,
  CabinClass,
  CrewRequestStatus,
  CrewRequestType,
  FlightStatus,
  MaintenanceStatus,
  MaintenanceType,
  PilotRank,
  UserRole,
} from '../core/api/api.models';
import { BadgeTone } from './components/status-badge/status-badge';
import type { MedicalStatus } from '../features/profile/profile.rules';

/** Libellés français des valeurs renvoyées par l'API (le code reste en anglais). */

export const FLIGHT_STATUS: Record<FlightStatus, { label: string; tone: BadgeTone }> = {
  SCHEDULED: { label: 'Programmé', tone: 'info' },
  DELAYED: { label: 'Retardé', tone: 'warning' },
  BOARDING: { label: 'Embarquement', tone: 'info' },
  DEPARTED: { label: 'Parti', tone: 'neutral' },
  ARRIVED: { label: 'Arrivé', tone: 'success' },
  CANCELLED: { label: 'Annulé', tone: 'danger' },
};

export const AIRCRAFT_STATUS: Record<AircraftStatus, { label: string; tone: BadgeTone }> = {
  AVAILABLE: { label: 'Disponible', tone: 'success' },
  IN_MAINTENANCE: { label: 'En maintenance', tone: 'warning' },
  OUT_OF_SERVICE: { label: 'Hors service', tone: 'danger' },
};

export const MAINTENANCE_TYPE: Record<MaintenanceType, string> = {
  LINE_CHECK: 'Visite de ligne',
  A_CHECK: 'Visite A',
  B_CHECK: 'Visite B',
  C_CHECK: 'Visite C',
  D_CHECK: 'Grande visite (D)',
  REPAIR: 'Panne / réparation',
};

export const MAINTENANCE_STATUS: Record<MaintenanceStatus, { label: string; tone: BadgeTone }> = {
  PLANNED: { label: 'Prévue', tone: 'info' },
  IN_PROGRESS: { label: 'En cours', tone: 'warning' },
  COMPLETED: { label: 'Terminée', tone: 'success' },
  CANCELLED: { label: 'Annulée', tone: 'neutral' },
};

export const PILOT_RANK: Record<PilotRank, string> = {
  CAPTAIN: 'Commandant de bord',
  FIRST_OFFICER: 'Officier pilote de ligne',
};

export const USER_ROLE: Record<UserRole, string> = {
  ADMIN: 'Administrateur',
  PLANNER: 'Planificateur',
  PILOT: 'Pilote',
};

export const CREW_REQUEST_TYPE: Record<CrewRequestType, string> = {
  LEAVE: 'Congé',
  SICK_LEAVE: 'Arrêt maladie',
  UNAVAILABILITY: 'Indisponibilité',
  FLIGHT_ASSIGNMENT: 'Demande de vol',
  FLIGHT_WITHDRAWAL: 'Retrait d’un vol',
  FLIGHT_ISSUE: 'Problème sur un vol',
};

export const CREW_REQUEST_STATUS: Record<CrewRequestStatus, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'En attente', tone: 'warning' },
  APPROVED: { label: 'Acceptée', tone: 'success' },
  REJECTED: { label: 'Refusée', tone: 'danger' },
  CANCELLED: { label: 'Annulée', tone: 'neutral' },
};

export const MEDICAL_STATUS: Record<MedicalStatus, { label: string; tone: BadgeTone }> = {
  VALID: { label: 'Valide', tone: 'success' },
  EXPIRING_SOON: { label: 'Expire bientôt', tone: 'warning' },
  EXPIRED: { label: 'Expirée', tone: 'danger' },
};

/** Classes dans l'ordre de la cabine, de l'avant vers l'arrière. */
export const CABIN_CLASS: Record<CabinClass, string> = {
  FIRST: 'Première',
  BUSINESS: 'Affaires',
  PREMIUM_ECONOMY: 'Premium économique',
  ECONOMY: 'Économique',
};
