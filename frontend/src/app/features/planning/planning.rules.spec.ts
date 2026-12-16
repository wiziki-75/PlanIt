import { Flight } from '../../core/api/api.models';
import { PlanningData, allConflicts, allIssues } from './planning.issues';
import {
  BLOCK_WIDTH,
  ISSUE_WIDTH,
  NO_FILTERS,
  PlanningFilters,
  dayIndicators,
  loadWindow,
  periodOf,
  planningRows,
  shiftDay,
} from './planning.rules';
import { aircraft, at, flight, maintenance, pilot, planningData } from './planning.testing';

/** Jeudi. */
const DAY = '2026-12-17';
const NO_AIRCRAFT = { aircraft: null };

describe('planning rules', () => {
  describe('period', () => {
    it('covers one day, or the week from Monday to Sunday', () => {
      expect(periodOf(DAY, 'day').days).toEqual([DAY]);
      const week = periodOf(DAY, 'week');
      expect(week.days[0]).toBe('2026-12-14');
      expect(week.days[6]).toBe('2026-12-20');
      // Lundi et dimanche donnent la même semaine.
      expect(periodOf('2026-12-14', 'week').days).toEqual(week.days);
      expect(periodOf('2026-12-20', 'week').days).toEqual(week.days);
    });

    it('moves across months and years', () => {
      expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
      expect(shiftDay('2027-01-03', -7)).toBe('2026-12-27');
    });

    it('loads the previous flights of each aircraft, and the next day', () => {
      const period = periodOf(DAY, 'day');
      const { from, to } = loadWindow(period);
      expect(Date.parse(from)).toBe(period.start - 3 * 86_400_000);
      expect(Date.parse(to)).toBe(period.end + 86_400_000);
    });
  });

  describe('rows', () => {
    const period = periodOf(DAY, 'day');
    // 100 pixels par heure.
    const rows = (data: PlanningData) => planningRows(data, allConflicts(data), period, 2400);

    it('puts flights without aircraft first, then one row per aircraft', () => {
      const result = rows(
        planningData({
          flights: [
            flight(1, at(DAY, '08:00'), at(DAY, '10:00')),
            flight(2, at(DAY, '08:00'), at(DAY, '10:00'), NO_AIRCRAFT),
            flight(3, at(DAY, '12:00'), at(DAY, '13:00'), { ...NO_AIRCRAFT, status: 'CANCELLED' }),
          ],
        }),
      );
      expect(result.map((r) => r.aircraft?.registration ?? 'à affecter')).toEqual(['à affecter', 'F-PLA1', 'F-PLA2']);
      expect(result.map((r) => r.blocks.map((b) => b.key))).toEqual([['f2'], ['f1'], []]);
    });

    it('shows a deactivated aircraft only while it still has something planned', () => {
      const fleet = [aircraft(1), aircraft(2, { active: false })];
      expect(rows(planningData({ aircraft: fleet })).length).toBe(2);
      const maintenances = [maintenance(1, 2, at(DAY, '08:00'), at(DAY, '10:00'))];
      expect(rows(planningData({ aircraft: fleet, maintenances })).length).toBe(3);
    });

    it('places a block at its time, and extends its bar with the delay', () => {
      const [, row] = rows(
        planningData({ flights: [flight(1, at(DAY, '08:00'), at(DAY, '10:00'), { status: 'DELAYED', delayMinutes: 30 })] }),
      );
      expect(row.blocks[0]).toMatchObject({ left: 800, width: 250, bar: { left: 0, width: 200, delay: 50 } });
    });

    it('widens a short flight to keep its label readable, without leaving the period', () => {
      const [, row] = rows(planningData({ flights: [flight(1, at(DAY, '23:30'), at(DAY, '23:59'))] }));
      const block = row.blocks[0];
      expect(block.width).toBe(BLOCK_WIDTH);
      expect(block.left + block.width).toBe(2400);
      expect(block.left + block.bar.left).toBe(2350);
    });

    it('cuts a flight that left the day before at the start of the day', () => {
      const [, row] = rows(planningData({ flights: [flight(1, at('2026-12-16', '22:00'), at(DAY, '02:00'))] }));
      expect(row.blocks[0]).toMatchObject({ left: 0, width: 200 });
    });

    it('stacks blocks that overlap instead of hiding one behind the other', () => {
      const [, row] = rows(
        planningData({
          flights: [
            flight(1, at(DAY, '08:00'), at(DAY, '10:00')),
            flight(2, at(DAY, '09:00'), at(DAY, '11:00')),
            flight(3, at(DAY, '14:00'), at(DAY, '16:00')),
          ],
        }),
      );
      expect(row.lanes).toBe(2);
      expect(row.blocks.map((b) => b.lane)).toEqual([0, 1, 0]);
      expect(row.blocks[0].width).toBeGreaterThanOrEqual(ISSUE_WIDTH);
    });

    it('only lets a flight move before its departure', () => {
      const movable = (status: Flight['status']) => {
        const [, row] = rows(planningData({ flights: [flight(1, at(DAY, '08:00'), at(DAY, '10:00'), { status })] }));
        return row.blocks[0].kind === 'flight' && row.blocks[0].movable;
      };
      expect((['SCHEDULED', 'DELAYED', 'BOARDING'] as const).every(movable)).toBe(true);
      expect((['DEPARTED', 'ARRIVED', 'CANCELLED'] as const).some(movable)).toBe(false);
    });

    it('filters by aircraft type, airport or problem, and dims the other flights', () => {
      const atr = { id: 9, name: '72-600', manufacturer: 'ATR', seatCount: 70 };
      const lyon = { id: 3, iataCode: 'LYS', city: 'Lyon', timezone: 'Europe/Paris' };
      const second = { id: 2, registration: 'F-PLA2', model: 'A320neo' };
      const data = planningData({
        aircraft: [aircraft(1), aircraft(2), aircraft(3, { aircraftType: atr })],
        flights: [
          flight(1, at(DAY, '08:00'), at(DAY, '10:00')),
          flight(2, at(DAY, '12:00'), at(DAY, '14:00'), { arrivalAirport: lyon }),
          flight(3, at(DAY, '08:00'), at(DAY, '10:00'), { aircraft: second }),
          flight(4, at(DAY, '08:00'), at(DAY, '10:00'), NO_AIRCRAFT),
        ],
        maintenances: [maintenance(1, 2, at(DAY, '07:00'), at(DAY, '09:00'))],
      });
      // Pour chaque rangée : ses vols non estompés.
      const shown = (filters: Partial<PlanningFilters>) =>
        planningRows(data, allConflicts(data), period, 2400, { ...NO_FILTERS, ...filters }).map(
          (r) => `${r.aircraft?.registration ?? 'à affecter'}: ${r.blocks.filter((b) => !b.dimmed).map((b) => b.key)}`,
        );
      expect(shown({ typeId: 9 })).toEqual(['à affecter: f4', 'F-PLA3: ']);
      expect(shown({ airportId: 3 })).toEqual(['à affecter: ', 'F-PLA1: f2']);
      expect(shown({ problemsOnly: true })).toEqual(['à affecter: f4', 'F-PLA2: f3']);
      const [, row] = planningRows(data, allConflicts(data), period, 2400, { ...NO_FILTERS, airportId: 3 });
      expect(row.blocks.map((b) => [b.key, b.dimmed])).toEqual([
        ['f1', true],
        ['f2', false],
      ]);
    });

    it('stays fast with 15 aircraft and 100 flights over a week', () => {
      const days = periodOf(DAY, 'week').days;
      const fleet = Array.from({ length: 15 }, (_, i) => aircraft(i + 1));
      const flights = Array.from({ length: 100 }, (_, i) => {
        const a = fleet[i % 15];
        return flight(i + 1, at(days[i % 7], '08:00'), at(days[i % 7], '10:00'), {
          aircraft: { id: a.id, registration: a.registration, model: a.model },
          captain: { id: 7, fullName: 'Claire Martin' },
        });
      });
      const data = planningData({ aircraft: fleet, flights, pilots: [pilot(7)] });
      const start = performance.now();
      const now = new Date(`${DAY}T12:00:00`);
      const result = planningRows(data, allIssues(data, now), periodOf(DAY, 'week'), 1400);
      expect(performance.now() - start).toBeLessThan(500);
      expect(result.flatMap((r) => r.blocks).length).toBe(100);
    });
  });

  describe('day indicators', () => {
    const indicators = (data: PlanningData, day = DAY, now = new Date(`${DAY}T12:00:00`)) =>
      dayIndicators(data, allConflicts(data), day, now);

    it('counts only the flights present on the day', () => {
      const data = planningData({
        flights: [
          flight(1, at('2026-12-16', '22:00'), at(DAY, '02:00')),
          flight(2, at(DAY, '08:00'), at(DAY, '10:00'), { status: 'DELAYED', delayMinutes: 35 }),
          flight(3, at(DAY, '12:00'), at(DAY, '13:00'), { status: 'DEPARTED', delayMinutes: 10 }),
          flight(4, at(DAY, '15:00'), at(DAY, '16:00'), { status: 'CANCELLED', delayMinutes: 90 }),
          flight(5, at('2026-12-18', '08:00'), at('2026-12-18', '10:00'), { delayMinutes: 120 }),
        ],
      });
      expect(indicators(data)).toMatchObject({
        flights: 3,
        startedBefore: 1,
        cancelled: 1,
        delayed: 2,
        maxDelay: 35,
        alerts: [],
      });
      expect(indicators(data, '2026-12-18')).toMatchObject({ flights: 1, delayed: 1, maxDelay: 120 });
    });

    it('counts the aircraft without maintenance on that day', () => {
      const data = planningData({
        aircraft: [aircraft(1), aircraft(2), aircraft(3), aircraft(4, { active: false })],
        maintenances: [
          maintenance(1, 1, at(DAY, '08:00'), at(DAY, '12:00')),
          maintenance(2, 2, at(DAY, '08:00'), at(DAY, '12:00'), { status: 'COMPLETED' }),
        ],
      });
      expect(indicators(data)).toMatchObject({ available: 2, fleet: 3 });
      expect(indicators(data, '2026-12-18')).toMatchObject({ available: 3, fleet: 3 });
    });

    it('counts an overrunning maintenance today, but not on the other days', () => {
      const data = planningData({ aircraft: [aircraft(1, { status: 'IN_MAINTENANCE' }), aircraft(2)] });
      expect(indicators(data).available).toBe(1);
      expect(indicators(data, '2026-12-18').available).toBe(2);
    });

    it('lists flights in conflict or without aircraft, with the reasons', () => {
      const data = planningData({
        flights: [
          flight(1, at(DAY, '08:00'), at(DAY, '10:00')),
          flight(2, at(DAY, '12:00'), at(DAY, '13:00'), NO_AIRCRAFT),
          flight(3, at(DAY, '15:00'), at(DAY, '16:00'), { ...NO_AIRCRAFT, status: 'CANCELLED' }),
        ],
        maintenances: [maintenance(1, 1, at(DAY, '07:00'), at(DAY, '12:00'))],
      });
      const { alerts } = indicators(data);
      expect(alerts.map((a) => a.flight.flightNumber)).toEqual(['PL101', 'PL102']);
      expect(alerts[0].reasons[0]).toContain('F-PLA1 est en maintenance');
      expect(alerts[1].reasons).toEqual(['Aucun avion affecté.']);
    });

    it('lists conflicts first, then flights without aircraft, then warnings', () => {
      const other = { id: 2, registration: 'F-PLA2', model: 'A320neo' };
      const data = planningData({
        flights: [
          flight(1, at(DAY, '08:00'), at(DAY, '10:00'), { aircraft: other }),
          flight(2, at(DAY, '12:00'), at(DAY, '13:00'), NO_AIRCRAFT),
          flight(3, at(DAY, '15:00'), at(DAY, '16:00')),
        ],
        maintenances: [maintenance(1, 1, at(DAY, '14:00'), at(DAY, '20:00'))],
      });
      const now = new Date(`${DAY}T06:00:00`);
      const { alerts } = dayIndicators(data, allIssues(data, now), DAY, now);
      expect(alerts.map((a) => [a.flight.id, a.kind])).toEqual([
        [3, 'conflict'],
        [2, 'unassigned'],
        [1, 'warning'],
      ]);
      expect(alerts[2].reasons).toEqual(['Il manque : commandant de bord et copilote.']);
    });
  });
});
