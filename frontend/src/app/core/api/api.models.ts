/** Modèles renvoyés par l'API backend (voir Swagger UI : /swagger-ui.html). */

export type AircraftStatus = 'AVAILABLE' | 'IN_MAINTENANCE' | 'OUT_OF_SERVICE';
export type PilotRank = 'CAPTAIN' | 'FIRST_OFFICER';
export type UserRole = 'ADMIN' | 'PLANNER' | 'PILOT';
export type FlightStatus = 'SCHEDULED' | 'DELAYED' | 'BOARDING' | 'DEPARTED' | 'ARRIVED' | 'CANCELLED';

export interface Airport {
  id: number;
  iataCode: string;
  name: string;
  city: string;
  country: string;
  /** Fuseau IANA, par exemple Europe/Paris. */
  timezone: string;
  latitude: number | null;
  longitude: number | null;
}

export interface Aircraft {
  id: number;
  registration: string;
  aircraftType: { id: number; name: string; manufacturer: string; seatCount: number };
  manufacturer: string;
  model: string;
  seatCapacity: number;
  /** Date ISO AAAA-MM-JJ. */
  inServiceDate: string | null;
  flightHours: number;
  /** Fait partie de la flotte ou non. La disponibilité est donnée par `status`. */
  active: boolean;
  /** Calculé par l'API : OUT_OF_SERVICE si inactif, IN_MAINTENANCE pendant une maintenance. */
  status: AircraftStatus;
}

/** Données envoyées pour créer ou modifier un avion (POST / PUT /api/aircraft). */
export interface AircraftRequest {
  registration: string;
  aircraftTypeId: number;
  inServiceDate: string;
  flightHours: number;
  active: boolean;
}

/** Types d'avion : ils viennent du jeu de démo (pas d'écran de gestion). */
export interface AircraftType {
  id: number;
  name: string;
  manufacturer: string;
  seatCount: number;
  /** Litres par heure de vol. */
  hourlyFuelConsumption: number | null;
  rangeKm: number | null;
}

/** LINE_CHECK à D_CHECK : visites programmées ; REPAIR : panne. */
export type MaintenanceType = 'LINE_CHECK' | 'A_CHECK' | 'B_CHECK' | 'C_CHECK' | 'D_CHECK' | 'REPAIR';
export type MaintenanceStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface Maintenance {
  id: number;
  aircraft: { id: number; registration: string; model: string };
  startAt: string;
  endAt: string;
  type: MaintenanceType;
  status: MaintenanceStatus;
  description: string;
  comment: string | null;
}

export interface MaintenanceRequest {
  aircraftId: number;
  startAt: string;
  endAt: string;
  type: MaintenanceType;
  status?: MaintenanceStatus;
  description: string;
  comment?: string | null;
}

export interface Pilot {
  id: number;
  licenseNumber: string;
  firstName: string;
  lastName: string;
  rank: PilotRank;
  email: string;
}

export interface Flight {
  id: number;
  flightNumber: string;
  departureAirport: { id: number; iataCode: string; city: string };
  arrivalAirport: { id: number; iataCode: string; city: string };
  scheduledDeparture: string;
  scheduledArrival: string;
  /** Retard en minutes (0 si à l'heure). */
  delayMinutes: number;
  /** Horaires prévus + retard : ce sont eux qui servent à situer l'avion en vol. */
  estimatedDeparture: string;
  estimatedArrival: string;
  aircraft: { id: number; registration: string; model: string } | null;
  captain: { id: number; fullName: string } | null;
  firstOfficer: { id: number; fullName: string } | null;
  status: FlightStatus;
}

/** Bloc réservé au pilote dans le profil (lecture seule). Dates au format ISO AAAA-MM-JJ. */
export interface PilotProfile {
  birthDate: string;
  rank: PilotRank;
  medicalExpiryDate: string;
  flightHours: number;
  /** Types d'avion sur lesquels le pilote est qualifié (ex. « A320 »). */
  qualifications: string[];
}

/** Profil de l'utilisateur connecté (GET /api/me/profile). */
export interface UserProfile {
  id: number;
  firstName: string;
  lastName: string;
  /** Géré par Keycloak : lecture seule. */
  email: string;
  role: UserRole;
  /** Présent seulement si l'utilisateur est un pilote. */
  pilot: PilotProfile | null;
}

/** Champs modifiables du profil (PUT /api/me/profile). */
export interface UpdateProfileRequest {
  firstName: string;
  lastName: string;
}

/** Utilisateur connecté (GET /api/me) : identité Keycloak et profils PlanIt reliés par l'e-mail. */
export interface Me {
  username: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  roles: UserRole[];
  userId: number | null;
  pilotId: number | null;
}

/** Format d'erreur de l'API (RFC 9457 Problem Details). */
export interface ProblemDetail {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  errors?: Record<string, string>;
}

/** Position réelle d'un vol lue sur le radar (GET /api/radar/positions). Seuls les vols retrouvés sont renvoyés. */
export interface RadarPosition {
  flightId: number;
  flightNumber: string;
  callsign: string;
  latitude: number;
  longitude: number;
  /** Cap en degrés (0 = nord), null si inconnu. */
  headingDegrees: number | null;
  altitudeMeters: number | null;
  speedMetersPerSecond: number | null;
  onGround: boolean;
  observedAt: string;
  source: string;
}
