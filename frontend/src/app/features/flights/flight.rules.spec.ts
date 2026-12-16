import { Aircraft, CrewRequest, Flight, Maintenance, Pilot } from '../../core/api/api.models';
import {
  aircraftConflicts,
  ConflictCode,
  flightConflicts,
  flightDuration,
  isCancellable,
  FlightDraft,
  overlaps,
  pilotConflicts,
  releasedResources,
  PlanningContext,
  RuleAirport,
  scheduleConflicts,
} from './flight.rules';

const CDG: RuleAirport = { id: 1, iataCode: 'CDG', timezone: 'Europe/Paris' };
const NCE: RuleAirport = { id: 2, iataCode: 'NCE', timezone: 'Europe/Paris' };
const JFK: RuleAirport = { id: 3, iataCode: 'JFK', timezone: 'America/New_York' };

const A320_TYPE = { id: 1, name: 'A320neo', manufacturer: 'Airbus', seatCount: 180 };
const ATR_TYPE = { id: 2, name: 'ATR 72', manufacturer: 'ATR', seatCount: 70 };

function aircraft(overrides: Partial<Aircraft> = {}): Aircraft {
  return {
    id: 1,
    registration: 'F-PLA1',
    aircraftType: A320_TYPE,
    manufacturer: 'Airbus',
    model: 'A320neo',
    seatCapacity: 180,
    inServiceDate: '2020-01-01',
    flightHours: 1000,
    active: true,
    status: 'AVAILABLE',
    ...overrides,
  };
}

function pilot(overrides: Partial<Pilot> = {}): Pilot {
  return {
    id: 1,
    userId: 1,
    licenseNumber: 'FR-001',
    firstName: 'Claire',
    lastName: 'Martin',
    rank: 'CAPTAIN',
    email: 'claire.martin@planit.test',
    birthDate: '1985-01-01',
    medicalExpiryDate: '2027-12-31',
    medicalValid: true,
    flightHours: 8000,
    active: true,
    qualifications: [A320_TYPE],
    ...overrides,
  };
}

const CAPTAIN = pilot();
const FIRST_OFFICER = pilot({ id: 2, userId: 2, firstName: 'Hugo', lastName: 'Bernard', rank: 'FIRST_OFFICER' });

function flight(overrides: Partial<Flight> = {}): Flight {
  return {
    id: 100,
    flightNumber: 'PL101',
    departureAirport: { id: 1, iataCode: 'CDG', city: 'Paris', timezone: 'Europe/Paris' },
    arrivalAirport: { id: 2, iataCode: 'NCE', city: 'Nice', timezone: 'Europe/Paris' },
    scheduledDeparture: '2026-12-20T07:00:00Z',
    scheduledArrival: '2026-12-20T08:30:00Z',
    delayMinutes: 0,
    estimatedDeparture: '2026-12-20T07:00:00Z',
    estimatedArrival: '2026-12-20T08:30:00Z',
    aircraft: { id: 1, registration: 'F-PLA1', model: 'A320neo' },
    captain: { id: 1, fullName: 'Claire Martin' },
    firstOfficer: { id: 2, fullName: 'Hugo Bernard' },
    status: 'SCHEDULED',
    ...overrides,
  };
}

function maintenance(overrides: Partial<Maintenance> = {}): Maintenance {
  return {
    id: 1,
    aircraft: { id: 1, registration: 'F-PLA1', model: 'A320neo' },
    startAt: '2026-12-20T06:00:00Z',
    endAt: '2026-12-20T12:00:00Z',
    type: 'A_CHECK',
    status: 'PLANNED',
    description: 'Visite A',
    comment: null,
    ...overrides,
  };
}

function absence(overrides: Partial<CrewRequest> = {}): CrewRequest {
  return {
    id: 1,
    pilot: { id: 1, fullName: 'Claire Martin' },
    flight: null,
    type: 'LEAVE',
    startDate: '2026-12-19',
    endDate: '2026-12-21',
    message: null,
    status: 'APPROVED',
    createdAt: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

/** Vol CDG → NCE du 20/12/2026, 08:00 → 09:30 heure de Paris, avec avion et équipage. */
function draft(overrides: Partial<FlightDraft> = {}): FlightDraft {
  return {
    flightNumber: 'PL201',
    departureAirport: CDG,
    arrivalAirport: NCE,
    scheduledDeparture: '2026-12-20T07:00:00Z',
    scheduledArrival: '2026-12-20T08:30:00Z',
    aircraft: aircraft(),
    captain: CAPTAIN,
    firstOfficer: FIRST_OFFICER,
    ...overrides,
  };
}

function context(overrides: Partial<PlanningContext> = {}): PlanningContext {
  return { flights: [], maintenances: [], crewRequests: [], ...overrides };
}

function codes(conflicts: { code: ConflictCode }[]): ConflictCode[] {
  return conflicts.map((c) => c.code);
}

describe('flight rules', () => {
  describe('flightConflicts', () => {
    it('accepts a flight with a free, qualified and fit crew', () => {
      expect(flightConflicts(draft(), context())).toEqual([]);
    });

    it('accepts a flight without aircraft nor crew, to be assigned later', () => {
      expect(flightConflicts(draft({ aircraft: null, captain: null, firstOfficer: null }), context())).toEqual([]);
    });

    it('returns every conflict, not only the first one', () => {
      const result = flightConflicts(
        draft({ aircraft: aircraft({ active: false }), captain: pilot({ active: false }) }),
        context({ maintenances: [maintenance()] }),
      );
      expect(codes(result)).toEqual(['AIRCRAFT_INACTIVE', 'AIRCRAFT_IN_MAINTENANCE', 'PILOT_INACTIVE']);
    });

    it('refuses the same pilot as captain and first officer', () => {
      const result = flightConflicts(draft({ firstOfficer: CAPTAIN }), context());
      expect(result).toContainEqual({
        code: 'SAME_PILOT',
        target: 'firstOfficer',
        message: 'Le commandant et le copilote doivent être deux pilotes différents.',
      });
    });

    it('refuses a first officer as captain, once', () => {
      const result = flightConflicts(draft({ captain: FIRST_OFFICER, firstOfficer: null }), context());
      expect(codes(result)).toEqual(['CAPTAIN_RANK']);
      expect(result[0].message).toBe("Hugo Bernard n'a pas le grade de commandant de bord.");
    });

    it('does not check the resources of a cancelled flight', () => {
      const result = flightConflicts(
        draft({ status: 'CANCELLED', aircraft: aircraft({ active: false }), captain: pilot({ active: false }) }),
        context(),
      );
      expect(result).toEqual([]);
    });

    it('still checks the airports, times and captain rank of a cancelled flight', () => {
      const result = flightConflicts(
        draft({ status: 'CANCELLED', arrivalAirport: CDG, captain: FIRST_OFFICER, firstOfficer: null }),
        context(),
      );
      expect(codes(result)).toEqual(['SAME_AIRPORT', 'CAPTAIN_RANK']);
    });

    it('skips resource checks while the times are invalid', () => {
      const result = flightConflicts(
        draft({ scheduledArrival: '2026-12-20T06:00:00Z' }),
        context({ maintenances: [maintenance()] }),
      );
      expect(codes(result)).toEqual(['ARRIVAL_NOT_AFTER_DEPARTURE']);
    });

    it('ignores the flight being edited', () => {
      const editing = flight({ id: 7 });
      expect(flightConflicts(draft({ id: 7 }), context({ flights: [editing] }))).toEqual([]);
    });
  });

  describe('scheduleConflicts', () => {
    it('refuses the same departure and arrival airport', () => {
      expect(codes(scheduleConflicts(draft({ arrivalAirport: CDG })))).toEqual(['SAME_AIRPORT']);
    });

    it('refuses an arrival at or before the departure', () => {
      const same = draft({ scheduledArrival: '2026-12-20T07:00:00Z' });
      expect(scheduleConflicts(same)).toEqual([
        { code: 'ARRIVAL_NOT_AFTER_DEPARTURE', target: 'schedule', message: "L'arrivée doit être après le départ." },
      ]);
    });

    it('ignores incomplete times', () => {
      expect(scheduleConflicts(draft({ scheduledDeparture: '', departureAirport: null }))).toEqual([]);
    });

    it('allows the same flight number on another day but not at the same departure time', () => {
      const existing = flight({ flightNumber: 'PL201' });
      expect(codes(scheduleConflicts(draft(), [existing]))).toEqual(['DUPLICATE_FLIGHT_NUMBER']);
      const nextDay = flight({ flightNumber: 'PL201', scheduledDeparture: '2026-12-21T07:00:00Z' });
      expect(scheduleConflicts(draft(), [nextDay])).toEqual([]);
    });
  });

  describe('aircraftConflicts', () => {
    it('refuses an aircraft out of service', () => {
      const result = aircraftConflicts(aircraft({ active: false }), draft(), context());
      expect(result).toEqual([{ code: 'AIRCRAFT_INACTIVE', target: 'aircraft', message: 'F-PLA1 est hors service.' }]);
    });

    it('refuses an aircraft in a planned or ongoing maintenance', () => {
      for (const status of ['PLANNED', 'IN_PROGRESS'] as const) {
        const result = aircraftConflicts(aircraft(), draft(), context({ maintenances: [maintenance({ status })] }));
        expect(codes(result)).toEqual(['AIRCRAFT_IN_MAINTENANCE']);
      }
      const [conflict] = aircraftConflicts(aircraft(), draft(), context({ maintenances: [maintenance()] }));
      expect(conflict.message).toBe('F-PLA1 est en maintenance sur ce créneau (20/12/2026 07:00 → 20/12/2026 13:00 (UTC+1)).');
    });

    it('ignores completed or cancelled maintenances, other aircraft and other slots', () => {
      const maintenances = [
        maintenance({ status: 'COMPLETED' }),
        maintenance({ status: 'CANCELLED' }),
        maintenance({ aircraft: { id: 2, registration: 'F-PLB2', model: 'ATR 72' } }),
        maintenance({ startAt: '2026-12-20T08:30:00Z', endAt: '2026-12-20T10:00:00Z' }),
      ];
      expect(aircraftConflicts(aircraft(), draft(), context({ maintenances }))).toEqual([]);
    });

    it('refuses an aircraft already flying at that time', () => {
      const busy = flight({ scheduledDeparture: '2026-12-20T08:00:00Z', scheduledArrival: '2026-12-20T09:30:00Z' });
      const result = aircraftConflicts(aircraft(), draft(), context({ flights: [busy] }));
      expect(result).toEqual([
        {
          code: 'AIRCRAFT_BUSY',
          target: 'aircraft',
          message: 'F-PLA1 est déjà affecté au vol PL101 (CDG → NCE) sur ce créneau.',
        },
      ]);
    });

    it('frees the aircraft of a cancelled flight', () => {
      const cancelled = flight({ status: 'CANCELLED' });
      expect(aircraftConflicts(aircraft(), draft(), context({ flights: [cancelled] }))).toEqual([]);
    });

    it('accepts back-to-back flights', () => {
      const before = flight({ scheduledDeparture: '2026-12-20T05:00:00Z', scheduledArrival: '2026-12-20T07:00:00Z' });
      expect(aircraftConflicts(aircraft(), draft(), context({ flights: [before] }))).toEqual([]);
    });
  });

  describe('pilotConflicts', () => {
    it('refuses a deactivated pilot', () => {
      const result = pilotConflicts(pilot({ active: false }), 'captain', draft(), aircraft(), context());
      expect(result).toEqual([{ code: 'PILOT_INACTIVE', target: 'captain', message: 'Claire Martin est désactivé.' }]);
    });

    it('requires the captain rank only for the captain', () => {
      expect(codes(pilotConflicts(FIRST_OFFICER, 'captain', draft(), aircraft(), context()))).toEqual(['CAPTAIN_RANK']);
      expect(pilotConflicts(FIRST_OFFICER, 'firstOfficer', draft(), aircraft(), context())).toEqual([]);
      expect(pilotConflicts(CAPTAIN, 'firstOfficer', draft(), aircraft(), context())).toEqual([]);
    });

    it('refuses a pilot not qualified on the aircraft type', () => {
      const atr = aircraft({ id: 2, registration: 'F-PLB2', aircraftType: ATR_TYPE });
      const result = pilotConflicts(CAPTAIN, 'captain', draft(), atr, context());
      expect(result).toEqual([
        { code: 'NOT_QUALIFIED', target: 'captain', message: "Claire Martin n'est pas qualifié sur ATR 72." },
      ]);
    });

    it('does not check the qualification without an aircraft', () => {
      expect(pilotConflicts(pilot({ qualifications: [] }), 'captain', draft(), null, context())).toEqual([]);
    });

    it('refuses a medical certificate expired at the flight date', () => {
      const expired = pilot({ medicalExpiryDate: '2026-12-19' });
      const [conflict] = pilotConflicts(expired, 'captain', draft(), aircraft(), context());
      expect(conflict).toEqual({
        code: 'MEDICAL_EXPIRED',
        target: 'captain',
        message: 'La visite médicale de Claire Martin expire le 19/12/2026, avant le vol du 20/12/2026.',
      });
      expect(pilotConflicts(pilot({ medicalExpiryDate: '2026-12-20' }), 'captain', draft(), aircraft(), context())).toEqual([]);
    });

    it('refuses a pilot without medical certificate', () => {
      const [conflict] = pilotConflicts(pilot({ medicalExpiryDate: null }), 'captain', draft(), aircraft(), context());
      expect(conflict.message).toBe("Claire Martin n'a pas de visite médicale enregistrée.");
    });

    it('checks the medical certificate on the local arrival date', () => {
      // Départ de Paris le 31/12 à 23:00 (22:00 UTC), arrivée à New York le 01/01 à 01:00 heure locale (06:00 UTC).
      const lateFlight = draft({
        arrivalAirport: JFK,
        scheduledDeparture: '2026-12-31T22:00:00Z',
        scheduledArrival: '2027-01-01T06:00:00Z',
      });
      const fitUntilNewYear = pilot({ medicalExpiryDate: '2026-12-31' });
      expect(codes(pilotConflicts(fitUntilNewYear, 'captain', lateFlight, aircraft(), context()))).toEqual(['MEDICAL_EXPIRED']);

      // Arrivée à New York le 31/12 à 23:30 heure locale (04:30 UTC le 01/01) : la visite est encore valide.
      const beforeMidnight = draft({ ...lateFlight, scheduledArrival: '2027-01-01T04:30:00Z' });
      expect(pilotConflicts(fitUntilNewYear, 'captain', beforeMidnight, aircraft(), context())).toEqual([]);
    });

    it('refuses a pilot with an approved absence over the flight dates', () => {
      for (const type of ['LEAVE', 'SICK_LEAVE', 'UNAVAILABILITY'] as const) {
        const result = pilotConflicts(CAPTAIN, 'captain', draft(), aircraft(), context({ crewRequests: [absence({ type })] }));
        expect(codes(result)).toEqual(['PILOT_ON_LEAVE']);
      }
      const [conflict] = pilotConflicts(CAPTAIN, 'captain', draft(), aircraft(), context({ crewRequests: [absence()] }));
      expect(conflict.message).toBe('Claire Martin est absent (congé) du 19/12/2026 au 21/12/2026.');
    });

    it('counts the first and last day of the absence', () => {
      const endsThatDay = absence({ startDate: '2026-12-15', endDate: '2026-12-20' });
      const startsThatDay = absence({ startDate: '2026-12-20', endDate: '2026-12-25' });
      for (const request of [endsThatDay, startsThatDay]) {
        expect(codes(pilotConflicts(CAPTAIN, 'captain', draft(), aircraft(), context({ crewRequests: [request] })))).toEqual([
          'PILOT_ON_LEAVE',
        ]);
      }
    });

    it('ignores absences not approved, flight requests, other pilots and other dates', () => {
      const crewRequests = [
        absence({ status: 'PENDING' }),
        absence({ status: 'REJECTED' }),
        absence({ type: 'FLIGHT_WITHDRAWAL' }),
        absence({ pilot: { id: 2, fullName: 'Hugo Bernard' } }),
        absence({ startDate: '2026-12-21', endDate: '2026-12-22' }),
      ];
      expect(pilotConflicts(CAPTAIN, 'captain', draft(), aircraft(), context({ crewRequests }))).toEqual([]);
    });

    it('refuses a pilot already flying at that time, as captain or first officer', () => {
      const asFirstOfficer = flight({
        aircraft: { id: 9, registration: 'F-PLZ9', model: 'A320neo' },
        captain: { id: 5, fullName: 'Autre Pilote' },
        firstOfficer: { id: 1, fullName: 'Claire Martin' },
      });
      const result = pilotConflicts(CAPTAIN, 'captain', draft(), aircraft(), context({ flights: [asFirstOfficer] }));
      expect(result).toEqual([
        {
          code: 'PILOT_BUSY',
          target: 'captain',
          message: 'Claire Martin est déjà affecté au vol PL101 (CDG → NCE) sur ce créneau.',
        },
      ]);
    });

    it('frees the crew of a cancelled flight', () => {
      const cancelled = flight({ status: 'CANCELLED' });
      expect(pilotConflicts(CAPTAIN, 'captain', draft(), aircraft(), context({ flights: [cancelled] }))).toEqual([]);
    });
  });

  describe('cancellation', () => {
    it('cancels only flights that have not left yet', () => {
      for (const status of ['SCHEDULED', 'DELAYED', 'BOARDING'] as const) {
        expect(isCancellable({ status })).toBe(true);
      }
      for (const status of ['DEPARTED', 'ARRIVED', 'CANCELLED'] as const) {
        expect(isCancellable({ status })).toBe(false);
      }
    });

    it('lists the aircraft and crew freed by the cancellation', () => {
      expect(releasedResources(flight())).toEqual([
        'Avion F-PLA1',
        'Claire Martin (commandant de bord)',
        'Hugo Bernard (copilote)',
      ]);
      expect(releasedResources(flight({ aircraft: null, captain: null, firstOfficer: null }))).toEqual([]);
    });
  });

  describe('helpers', () => {
    it('writes the flight duration', () => {
      expect(flightDuration('2026-12-20T07:00:00Z', '2026-12-20T08:30:00Z')).toBe('1 h 30');
      expect(flightDuration('2026-12-20T07:00:00Z', '2026-12-20T07:45:00Z')).toBe('45 min');
      expect(flightDuration('2026-12-20T07:00:00Z', '2026-12-20T15:05:00Z')).toBe('8 h 05');
      expect(flightDuration('2026-12-20T07:00:00Z', '2026-12-20T15:00:00Z')).toBe('8 h');
      expect(flightDuration('2026-12-20T07:00:00Z', '2026-12-20T07:00:00Z')).toBeNull();
      expect(flightDuration('', '2026-12-20T07:00:00Z')).toBeNull();
    });

    it('treats intervals as [start, end[', () => {
      expect(overlaps('2026-12-20T07:00:00Z', '2026-12-20T08:00:00Z', '2026-12-20T07:59:00Z', '2026-12-20T09:00:00Z')).toBe(true);
      expect(overlaps('2026-12-20T07:00:00Z', '2026-12-20T08:00:00Z', '2026-12-20T08:00:00Z', '2026-12-20T09:00:00Z')).toBe(false);
    });
  });
});
