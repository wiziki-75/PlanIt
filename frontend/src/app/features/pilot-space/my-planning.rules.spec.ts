import { CrewRequest } from '../../core/api/api.models';
import { at, flight } from '../planning/planning.testing';
import { calendarDays, calendarPeriod, dayTitle, periodTitle, shiftPeriod } from './my-planning.rules';

function absence(id: number, startDate: string, endDate: string, overrides: Partial<CrewRequest> = {}): CrewRequest {
  return {
    id,
    pilot: { id: 1, fullName: 'Claire Martin' },
    flight: null,
    type: 'LEAVE',
    startDate,
    endDate,
    message: null,
    status: 'APPROVED',
    createdAt: '2027-01-01T10:00:00Z',
    ...overrides,
  };
}

/** Mercredi 13 janvier 2027. */
const DAY = '2027-01-13';
const NOW = new Date(at(DAY, '12:00'));

describe('my planning rules', () => {
  describe('calendarPeriod', () => {
    it('covers the week from Monday to Sunday', () => {
      const period = calendarPeriod(DAY, 'week');
      expect(period.days).toEqual([
        '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16', '2027-01-17',
      ]);
      expect(period.start).toBe(Date.parse(at('2027-01-11', '00:00')));
      expect(period.end).toBe(Date.parse(at('2027-01-18', '00:00')));
    });

    it('fills the month with whole weeks', () => {
      // Janvier 2027 : du vendredi 1er au dimanche 31.
      const period = calendarPeriod(DAY, 'month');
      expect(period.days[0]).toBe('2026-12-28');
      expect(period.days.at(-1)).toBe('2027-01-31');
      expect(period.days.length).toBe(35);
      expect(period.end).toBe(Date.parse(at('2027-02-01', '00:00')));
    });
  });

  describe('calendarDays', () => {
    it('puts each flight on its departure day, in order', () => {
      const days = calendarDays(
        DAY,
        'week',
        [
          flight(2, at('2027-01-13', '15:00'), at('2027-01-13', '17:00')),
          flight(1, at('2027-01-13', '08:00'), at('2027-01-13', '10:00')),
          flight(3, at('2027-01-14', '23:00'), at('2027-01-15', '01:00')), // de nuit : rangé au jour du départ
          flight(4, at('2027-01-20', '08:00'), at('2027-01-20', '10:00')), // semaine suivante
        ],
        [],
        NOW,
      );
      const flightsOf = (day: string) => days.find((d) => d.day === day)!.flights.map((f) => f.id);
      expect(flightsOf('2027-01-13')).toEqual([1, 2]);
      expect(flightsOf('2027-01-14')).toEqual([3]);
      expect(flightsOf('2027-01-15')).toEqual([]);
      expect(days.flatMap((d) => d.flights).map((f) => f.id)).not.toContain(4);
    });

    it('marks today, the weekend and the days outside the month', () => {
      const week = calendarDays(DAY, 'week', [], [], NOW);
      expect(week.filter((d) => d.today).map((d) => d.day)).toEqual(['2027-01-13']);
      expect(week.filter((d) => d.weekend).map((d) => d.day)).toEqual(['2027-01-16', '2027-01-17']);
      expect(week.every((d) => d.inPeriod)).toBe(true);

      const month = calendarDays(DAY, 'month', [], [], NOW);
      expect(month.filter((d) => !d.inPeriod).map((d) => d.day)).toEqual([
        '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
      ]);
    });

    it('shows the approved and pending absences, not the refused ones nor the flight requests', () => {
      const days = calendarDays(
        DAY,
        'week',
        [],
        [
          absence(1, '2027-01-10', '2027-01-12'),
          absence(2, '2027-01-14', '2027-01-14', { type: 'SICK_LEAVE', status: 'PENDING' }),
          absence(3, '2027-01-15', '2027-01-15', { status: 'REJECTED' }),
          absence(4, '2027-01-16', '2027-01-16', { type: 'FLIGHT_WITHDRAWAL' }),
        ],
        NOW,
      );
      const labels = Object.fromEntries(days.map((d) => [d.day, d.absence?.label ?? null]));
      expect(labels).toEqual({
        '2027-01-11': 'Congé',
        '2027-01-12': 'Congé',
        '2027-01-13': null,
        '2027-01-14': 'Arrêt maladie (en attente)',
        '2027-01-15': null,
        '2027-01-16': null,
        '2027-01-17': null,
      });
    });

    it('prefers an approved absence over a pending request on the same day', () => {
      const [monday] = calendarDays(
        DAY,
        'week',
        [],
        [
          absence(1, '2027-01-11', '2027-01-11', { type: 'UNAVAILABILITY', status: 'PENDING' }),
          absence(2, '2027-01-11', '2027-01-11'),
        ],
        NOW,
      );
      expect(monday.absence?.request.id).toBe(2);
      expect(monday.absence?.pending).toBe(false);
    });
  });

  describe('navigation and titles', () => {
    it('moves by week or by month', () => {
      expect(shiftPeriod(DAY, 'week', 1)).toBe('2027-01-20');
      expect(shiftPeriod(DAY, 'week', -1)).toBe('2027-01-06');
      expect(shiftPeriod(DAY, 'month', 1)).toBe('2027-02-01');
      expect(shiftPeriod('2027-01-31', 'month', -1)).toBe('2026-12-01');
    });

    it('describes the period and the day', () => {
      expect(periodTitle(DAY, 'week')).toBe('Semaine du 11 au 17 janvier 2027');
      expect(periodTitle('2027-02-01', 'week')).toBe('Semaine du 1 au 7 février 2027');
      expect(periodTitle('2027-02-26', 'week')).toBe('Semaine du 22 au 28 février 2027');
      expect(periodTitle('2027-03-31', 'week')).toBe('Semaine du 29 mars au 4 avril 2027');
      expect(periodTitle('2026-12-30', 'week')).toBe('Semaine du 28 déc. 2026 au 3 janv. 2027');
      expect(periodTitle(DAY, 'month')).toBe('Janvier 2027');
      expect(dayTitle(DAY)).toBe('mercredi 13 janvier');
    });
  });
});
