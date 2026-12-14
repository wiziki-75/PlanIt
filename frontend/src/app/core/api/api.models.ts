/** Modèles renvoyés par l'API backend (voir Swagger UI : /swagger-ui.html). */

export type AircraftStatus = 'AVAILABLE' | 'IN_MAINTENANCE' | 'OUT_OF_SERVICE';
export type PilotRank = 'CAPTAIN' | 'FIRST_OFFICER';
export type FlightStatus = 'SCHEDULED' | 'DELAYED' | 'BOARDING' | 'DEPARTED' | 'ARRIVED' | 'CANCELLED';

export interface Airport {
  id: number;
  iataCode: string;
  name: string;
  city: string;
  country: string;
}

export interface Aircraft {
  id: number;
  registration: string;
  manufacturer: string;
  model: string;
  seatCapacity: number;
  status: AircraftStatus;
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
  aircraft: { id: number; registration: string; model: string } | null;
  captain: { id: number; fullName: string } | null;
  firstOfficer: { id: number; fullName: string } | null;
  status: FlightStatus;
}

export type UserRole = 'ADMIN' | 'PLANNER' | 'PILOT';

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
