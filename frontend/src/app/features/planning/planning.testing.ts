import { Aircraft, Flight, Maintenance, Pilot } from '../../core/api/api.models';
import { PlanningData } from './planning.issues';

/** Données de test du planning. Les heures sont celles du navigateur, comme à l'écran. */

const A320 = { id: 1, name: 'A320neo', manufacturer: 'Airbus', seatCount: 186 };

/** Instant ISO du jour AAAA-MM-JJ à HH:mm, à l'heure du navigateur. */
export function at(day: string, time: string): string {
  return new Date(`${day}T${time}:00`).toISOString();
}

export function aircraft(id: number, overrides: Partial<Aircraft> = {}): Aircraft {
  return {
    id,
    registration: `F-PLA${id}`,
    aircraftType: A320,
    manufacturer: 'Airbus',
    model: 'A320neo',
    seatCapacity: 186,
    inServiceDate: '2020-01-01',
    flightHours: 1000,
    active: true,
    status: 'AVAILABLE',
    ...overrides,
  };
}

/** Vol CDG → NCE sur l'avion 1, sans équipage. */
export function flight(id: number, departure: string, arrival: string, overrides: Partial<Flight> = {}): Flight {
  const delay = (overrides.delayMinutes ?? 0) * 60_000;
  return {
    id,
    flightNumber: `PL${100 + id}`,
    departureAirport: { id: 1, iataCode: 'CDG', city: 'Paris', timezone: 'Europe/Paris' },
    arrivalAirport: { id: 2, iataCode: 'NCE', city: 'Nice', timezone: 'Europe/Paris' },
    scheduledDeparture: departure,
    scheduledArrival: arrival,
    delayMinutes: 0,
    estimatedDeparture: new Date(Date.parse(departure) + delay).toISOString(),
    estimatedArrival: new Date(Date.parse(arrival) + delay).toISOString(),
    aircraft: { id: 1, registration: 'F-PLA1', model: 'A320neo' },
    captain: null,
    firstOfficer: null,
    status: 'SCHEDULED',
    ...overrides,
  };
}

export function maintenance(id: number, aircraftId: number, startAt: string, endAt: string, overrides: Partial<Maintenance> = {}): Maintenance {
  return {
    id,
    aircraft: { id: aircraftId, registration: `F-PLA${aircraftId}`, model: 'A320neo' },
    startAt,
    endAt,
    type: 'A_CHECK',
    status: 'PLANNED',
    description: 'Visite A programmée',
    comment: null,
    ...overrides,
  };
}

export function pilot(id: number, overrides: Partial<Pilot> = {}): Pilot {
  return {
    id,
    userId: id,
    licenseNumber: `FR-00${id}`,
    firstName: 'Claire',
    lastName: 'Martin',
    rank: 'CAPTAIN',
    email: 'claire.martin@planit.test',
    birthDate: '1985-01-01',
    medicalExpiryDate: '2099-12-31',
    medicalValid: true,
    flightHours: 8000,
    active: true,
    qualifications: [A320],
    ...overrides,
  };
}

export function planningData(overrides: Partial<PlanningData> = {}): PlanningData {
  return { aircraft: [aircraft(1), aircraft(2)], pilots: [], flights: [], maintenances: [], crewRequests: [], ...overrides };
}
