import { Flight } from '../../core/api/api.models';
import {
  PlanningData,
  allConflicts,
  allIssues,
  allWarnings,
  conflictsOn,
  needsAnotherAircraft,
  suggestAircraft,
} from './planning.issues';
import { aircraft, at, flight, maintenance, pilot, planningData } from './planning.testing';

const DAY = '2026-12-17';
const NOW = new Date(`${DAY}T06:00:00`);

const CLAIRE = { id: 7, fullName: 'Claire Martin' };
const HUGO = { id: 8, fullName: 'Hugo Bernard' };
const CREW = { captain: CLAIRE, firstOfficer: HUGO };
const PARIS = { id: 1, iataCode: 'CDG', city: 'Paris', timezone: 'Europe/Paris' };
const NICE = { id: 2, iataCode: 'NCE', city: 'Nice', timezone: 'Europe/Paris' };
const on = (id: number) => ({ aircraft: { id, registration: `F-PLA${id}`, model: 'A320neo' } });

/** Vol avec équipage complet. `leg` impair : Paris → Nice, pair : Nice → Paris. */
function leg(id: number, from: string, to: string, overrides: Partial<Flight> = {}): Flight {
  const route = id % 2 ? {} : { departureAirport: NICE, arrivalAirport: PARIS };
  return flight(id, at(DAY, from), at(DAY, to), { ...CREW, ...route, ...overrides });
}

const codes = (data: PlanningData, id: number) => (allWarnings(data, NOW).get(id) ?? []).map((w) => w.code);
const messages = (data: PlanningData, id: number) => (allWarnings(data, NOW).get(id) ?? []).map((w) => w.message);

describe('planning issues', () => {
  describe('conflicts', () => {
    it('reports both flights of an overlap, with the reason', () => {
      const data = planningData({
        flights: [flight(1, at(DAY, '08:00'), at(DAY, '10:00')), flight(2, at(DAY, '09:00'), at(DAY, '11:00'))],
      });
      const conflicts = allConflicts(data);
      expect(conflicts.get(1)?.[0].message).toContain('F-PLA1 est déjà affecté au vol PL102');
      expect(conflicts.get(2)?.[0].message).toContain('F-PLA1 est déjà affecté au vol PL101');
    });

    it('ignores arrived and cancelled flights', () => {
      const flights = (['ARRIVED', 'CANCELLED', 'SCHEDULED'] as const).map((status, i) =>
        flight(i + 1, at(DAY, '08:00'), at(DAY, '10:00'), { status }),
      );
      const data = planningData({ aircraft: [aircraft(1, { active: false })], flights });
      expect([...allConflicts(data).keys()]).toEqual([3]);
    });

    it('checks the crew on the target aircraft', () => {
      const atr = aircraft(2, { aircraftType: { id: 9, name: '72-600', manufacturer: 'ATR', seatCount: 70 } });
      const data = planningData({ aircraft: [aircraft(1), atr], pilots: [pilot(7)] });
      const f = flight(1, at(DAY, '08:00'), at(DAY, '10:00'), { captain: CLAIRE });
      expect(conflictsOn(f, atr, data).map((c) => c.message)).toEqual(["Claire Martin n'est pas qualifié sur 72-600."]);
      expect(conflictsOn(f, aircraft(1), data)).toEqual([]);
      expect(conflictsOn(f, null, data)).toEqual([]);
    });
  });

  describe('delay chain', () => {
    it('warns when the aircraft and the crew land after the next departure', () => {
      const data = planningData({
        flights: [leg(1, '08:00', '10:00', { status: 'DELAYED', delayMinutes: 75 }), leg(2, '11:00', '12:30')],
      });
      expect(messages(data, 2)).toEqual([
        'F-PLA1, Claire Martin et Hugo Bernard arrivent du vol PL101 vers 11:15, après le départ de 11:00.',
      ]);
      expect(codes(data, 1)).toEqual([]);
    });

    it('follows a pilot who changes aircraft', () => {
      const data = planningData({
        flights: [
          leg(1, '08:00', '10:00', { status: 'DEPARTED', delayMinutes: 75 }),
          leg(2, '11:00', '12:30', { ...on(2), firstOfficer: { id: 9, fullName: 'Autre Pilote' } }),
        ],
      });
      expect(messages(data, 2)).toEqual([
        'Claire Martin arrive du vol PL101 vers 11:15, après le départ de 11:00.',
      ]);
    });

    it('carries the delay over to the flights that follow', () => {
      const flights = [
        leg(1, '08:00', '10:00', { status: 'DELAYED', delayMinutes: 120 }),
        leg(2, '11:00', '12:30'),
        leg(3, '13:00', '14:30'),
        leg(4, '18:00', '19:30'),
      ];
      const data = planningData({ flights });
      // Le 2 part à 12 h au lieu de 11 h et arrive à 13 h 30 : le 3 est touché à son tour, pas le 4.
      expect(messages(data, 3)[0]).toContain('arrivent du vol PL102 vers 13:30, après le départ de 13:00.');
      expect(codes(data, 4)).toEqual([]);
    });

    it('stops once the next flight is postponed, the previous one has landed or is cancelled', () => {
      const late = (overrides: Partial<Flight>) => leg(1, '08:00', '10:00', { delayMinutes: 75, ...overrides });
      const next = leg(2, '11:00', '12:30');
      const postponed = leg(2, '11:00', '12:30', { status: 'DELAYED', delayMinutes: 90 });
      expect(codes(planningData({ flights: [late({ status: 'DELAYED' }), postponed] }), 2)).toEqual([]);
      expect(codes(planningData({ flights: [late({ status: 'ARRIVED' }), next] }), 2)).toEqual([]);
      expect(codes(planningData({ flights: [late({ status: 'CANCELLED' }), next] }), 2)).toEqual([]);
    });
  });

  describe('previous flight of the aircraft', () => {
    it('warns when the aircraft is not at the departure airport', () => {
      const data = planningData({ flights: [leg(1, '08:00', '10:00'), leg(3, '12:00', '14:00')] });
      expect(messages(data, 3)).toEqual([
        'F-PLA1 se trouve à Nice (NCE) après PL101, mais ce vol part de Paris (CDG).',
      ]);
    });

    it('warns below 45 minutes on the ground, delay included', () => {
      const ground = (from: string, delayMinutes = 0) =>
        codes(planningData({ flights: [leg(1, '08:00', '10:00', { delayMinutes }), leg(2, from, '13:00')] }), 2);
      expect(ground('10:44')).toEqual(['SHORT_TURNAROUND']);
      expect(ground('10:45')).toEqual([]);
      expect(ground('11:00', 20)).toEqual(['SHORT_TURNAROUND']);
    });

    it('does not compare with a flight of another aircraft or from several days ago', () => {
      const old = flight(1, at('2026-12-14', '08:00'), at('2026-12-14', '10:00'), CREW);
      expect(codes(planningData({ flights: [old, leg(3, '12:00', '14:00')] }), 3)).toEqual([]);
      expect(codes(planningData({ flights: [leg(1, '08:00', '10:00', on(2)), leg(3, '12:00', '14:00')] }), 3)).toEqual([]);
    });
  });

  describe('incomplete crew', () => {
    it('names the missing role in the last 72 hours before departure', () => {
      const crewOf = (overrides: Partial<Flight>) =>
        messages(planningData({ flights: [leg(1, '08:00', '10:00', overrides)] }), 1);
      expect(crewOf({ captain: null })).toEqual(['Il manque : commandant de bord.']);
      expect(crewOf({ firstOfficer: null })).toEqual(['Il manque : copilote.']);
      expect(crewOf({ captain: null, firstOfficer: null })).toEqual(['Il manque : commandant de bord et copilote.']);
      expect(crewOf({ captain: null, status: 'DEPARTED' })).toEqual([]);
    });

    it('stays silent for a flight further away', () => {
      const far = flight(1, at('2026-12-20', '07:00'), at('2026-12-20', '09:00'));
      expect(codes(planningData({ flights: [far] }), 1)).toEqual([]);
    });
  });

  it('puts conflicts before warnings', () => {
    const data = planningData({
      flights: [leg(1, '08:00', '10:00', { captain: null })],
      maintenances: [maintenance(1, 1, at(DAY, '07:00'), at(DAY, '12:00'))],
    });
    expect(allIssues(data, NOW).get(1)?.map((i) => i.code)).toEqual(['AIRCRAFT_IN_MAINTENANCE', 'CREW_INCOMPLETE']);
  });

  describe('aircraft suggestions', () => {
    const names = (f: Flight, data: PlanningData, seats = 0) =>
      suggestAircraft(f, data, NOW, seats).map((s) => s.aircraft.registration);

    it('only offers aircraft that break no rule and have enough seats', () => {
      const f = leg(1, '08:00', '10:00');
      const data = planningData({
        aircraft: [
          aircraft(1),
          aircraft(2),
          aircraft(3, { active: false }),
          aircraft(4),
          aircraft(5),
          aircraft(6, { seatCapacity: 70 }),
        ],
        flights: [f, flight(2, at(DAY, '09:00'), at(DAY, '11:00'), on(4))],
        maintenances: [maintenance(1, 5, at(DAY, '07:00'), at(DAY, '12:00'))],
      });
      expect(names(f, data, 100)).toEqual(['F-PLA2']);
      expect(names(f, data, 70)).toEqual(['F-PLA2', 'F-PLA6']);
    });

    it('puts first the aircraft without warning, then those of the same type', () => {
      const f = leg(1, '08:00', '10:00');
      const other = { id: 9, name: 'A321', manufacturer: 'Airbus', seatCount: 220 };
      const data = planningData({
        aircraft: [aircraft(1), aircraft(2), aircraft(3, { aircraftType: other }), aircraft(4)],
        // F-PLA2 repart de Nice 20 min après l'arrivée : possible, mais à surveiller.
        flights: [f, leg(2, '10:20', '12:00', { ...on(2), captain: null, firstOfficer: null })],
      });
      const suggestions = suggestAircraft(f, data, NOW, 0);
      expect(suggestions.map((s) => s.aircraft.registration)).toEqual(['F-PLA4', 'F-PLA3', 'F-PLA2']);
      expect(suggestions[2].warnings.map((w) => w.message)).toEqual([
        "PL102 : F-PLA2 n'a que 20 min d'escale après PL101 (45 min conseillées).",
      ]);
    });

    it('helps for a flight without aircraft or with a problem, but not for a missing crew', () => {
      const data = planningData({ flights: [leg(1, '08:00', '10:00', { captain: null })] });
      const issues = allIssues(data, NOW).get(1)!;
      expect(needsAnotherAircraft(data.flights[0], issues)).toBe(false);
      expect(needsAnotherAircraft({ ...data.flights[0], aircraft: null }, issues)).toBe(true);
      expect(needsAnotherAircraft({ ...data.flights[0], aircraft: null, status: 'CANCELLED' }, [])).toBe(false);
    });
  });
});
