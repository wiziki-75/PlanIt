import { AircraftStatus, FlightStatus, PilotRank, UserRole } from '../core/api/api.models';
import { BadgeTone } from './components/status-badge/status-badge';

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

export const PILOT_RANK: Record<PilotRank, string> = {
  CAPTAIN: 'Commandant de bord',
  FIRST_OFFICER: 'Officier pilote de ligne',
};

export const USER_ROLE: Record<UserRole, string> = {
  ADMIN: 'Administrateur',
  PLANNER: 'Planificateur',
  PILOT: 'Pilote',
};
