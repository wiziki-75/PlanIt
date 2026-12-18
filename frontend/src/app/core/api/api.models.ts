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
  /** Fuseau IANA (ex. « Europe/Paris ») : les horaires du vol s'affichent dans ce fuseau. */
  timezone: string;
  latitude: number | null;
  longitude: number | null;
}

export type AirportRequest = Omit<Airport, 'id'>;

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
  userId: number;
  licenseNumber: string;
  firstName: string;
  lastName: string;
  rank: PilotRank;
  email: string;
  /** Date ISO AAAA-MM-JJ. */
  birthDate: string | null;
  medicalExpiryDate: string | null;
  /** Calculé par l'API : visite médicale valide aujourd'hui. */
  medicalValid: boolean;
  flightHours: number;
  /** Faux pour un pilote désactivé : il garde ses vols passés mais ne peut plus être affecté. */
  active: boolean;
  qualifications: { id: number; name: string; manufacturer: string; seatCount: number }[];
}

/**
 * Données envoyées pour créer (POST) ou modifier (PUT /api/pilots/{id}) un pilote.
 * À la création, firstName, lastName et email créent aussi l'utilisateur ; ils sont ignorés à la modification.
 */
export interface PilotRequest {
  firstName?: string;
  lastName?: string;
  email?: string;
  licenseNumber: string;
  birthDate: string;
  rank: PilotRank;
  medicalExpiryDate: string;
  flightHours: number;
  qualificationIds: number[];
}

export type CrewRequestType = 'LEAVE' | 'SICK_LEAVE' | 'UNAVAILABILITY' | 'FLIGHT_ASSIGNMENT' | 'FLIGHT_WITHDRAWAL' | 'FLIGHT_ISSUE';
export type CrewRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

/** Demande envoyée par un pilote (congé, indisponibilité, affectation ou retrait d'un vol). */
export interface CrewRequest {
  id: number;
  pilot: { id: number; fullName: string };
  flight: { id: number; flightNumber: string; scheduledDeparture: string } | null;
  type: CrewRequestType;
  startDate: string | null;
  endDate: string | null;
  message: string | null;
  status: CrewRequestStatus;
  createdAt: string;
}

/** Corps d'une nouvelle demande : dates pour une absence, vol pour une demande liée à un vol. */
export interface CrewRequestInput {
  pilotId: number;
  type: CrewRequestType;
  flightId?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  message?: string | null;
}

/** Aéroport tel que résumé dans un vol. */
export interface FlightAirport {
  id: number;
  iataCode: string;
  city: string;
  /** Fuseau IANA de l'aéroport (ex. « Europe/Paris »). */
  timezone: string;
}

/** Vol. Les horaires sont des instants ISO en UTC, à afficher dans le fuseau de l'aéroport. */
export interface Flight {
  id: number;
  flightNumber: string;
  departureAirport: FlightAirport;
  arrivalAirport: FlightAirport;
  scheduledDeparture: string;
  scheduledArrival: string;
  /** Retard en minutes, 0 si le vol est à l'heure. */
  delayMinutes: number;
  /** Calculé par l'API : horaire prévu + retard. */
  estimatedDeparture: string;
  estimatedArrival: string;
  aircraft: { id: number; registration: string; model: string } | null;
  captain: { id: number; fullName: string } | null;
  firstOfficer: { id: number; fullName: string } | null;
  status: FlightStatus;
}

/**
 * Vol à venir dont l'équipage est incomplet (GET /api/flights/open), pour une demande d'affectation.
 * Résumé seulement : un pilote ne voit pas l'avion ni l'équipage des vols qui ne sont pas les siens.
 */
export interface OpenFlight {
  id: number;
  flightNumber: string;
  departureAirport: FlightAirport;
  arrivalAirport: FlightAirport;
  scheduledDeparture: string;
  scheduledArrival: string;
  /** Places libres dans l'équipage. */
  openSeats: PilotRank[];
}

/**
 * Création (POST) ou modification (PUT /api/flights/{id}) d'un vol.
 * L'avion et l'équipage sont facultatifs : ils peuvent être affectés plus tard.
 */
export interface FlightRequest {
  /** Ex. « PL101 » : se répète chaque jour, unique avec l'heure de départ. */
  flightNumber: string;
  departureAirportId: number;
  arrivalAirportId: number;
  /** Instants ISO en UTC. */
  scheduledDeparture: string;
  scheduledArrival: string;
  aircraftId?: number | null;
  /** Doit avoir le grade CAPTAIN. */
  captainId?: number | null;
  firstOfficerId?: number | null;
  /** SCHEDULED par défaut. */
  status?: FlightStatus;
  /** 0 par défaut. */
  delayMinutes?: number;
}

/** Suivi d'un vol (PATCH /api/flights/{id}/status) : sert aussi à l'annuler. */
export interface FlightStatusUpdate {
  status: FlightStatus;
  /** Garde le retard actuel s'il est absent. */
  delayMinutes?: number;
}

/** Filtres de la liste des vols (GET /api/flights). Dates : instants ISO. */
export interface FlightFilters {
  status?: FlightStatus;
  /** Vols partant à partir de cet instant. */
  from?: string;
  /** Vols partant avant cet instant. */
  to?: string;
  /** Vols partant de cet aéroport ou y arrivant. */
  airportId?: number;
  aircraftId?: number;
  /** Vols où ce pilote est commandant ou copilote. */
  pilotId?: number;
}

export type CabinClass = 'ECONOMY' | 'PREMIUM_ECONOMY' | 'BUSINESS' | 'FIRST';

/** Tarif d'une classe sur un vol. */
export interface Fare {
  id: number;
  flightId: number;
  flightNumber: string;
  cabinClass: CabinClass;
  price: number;
  seatsSold: number;
}

/** Création ou modification d'un tarif : un seul par classe et par vol ; flightId est ignoré en modification. */
export interface FareRequest {
  flightId: number;
  cabinClass: CabinClass;
  price: number;
  /** Ne peut pas dépasser le nombre de sièges de l'avion affecté. */
  seatsSold: number;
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
