import { CrewRequest } from '../../core/api/api.models';
import { at, flight, pilot } from '../planning/planning.testing';
import {
  crewMate,
  delayLabel,
  formatMinutes,
  isInFlight,
  monthOf,
  nextFlight,
  pilotAlerts,
  plannedHours,
  weekOf,
} from './pilot-dashboard.rules';

/** Lundi 11 janvier 2027, midi (heure du navigateur). */
const NOW = new Date(at('2027-01-11', '12:00'));

function request(id: number, status: CrewRequest['status']): CrewRequest {
  return {
    id,
    pilot: { id: 1, fullName: 'Claire Martin' },
    flight: null,
    type: 'LEAVE',
    startDate: '2027-02-01',
    endDate: '2027-02-07',
    message: null,
    status,
    createdAt: '2027-01-01T10:00:00Z',
  };
}

describe('pilot dashboard rules', () => {
  describe('nextFlight', () => {
    it('returns the first upcoming flight, neither cancelled nor arrived', () => {
      const flights = [
        flight(1, at('2027-01-13', '08:00'), at('2027-01-13', '10:00')),
        flight(2, at('2027-01-12', '08:00'), at('2027-01-12', '10:00'), { status: 'CANCELLED' }),
        flight(3, at('2027-01-10', '08:00'), at('2027-01-10', '10:00'), { status: 'ARRIVED' }),
        flight(4, at('2027-01-12', '14:00'), at('2027-01-12', '16:00')),
      ];
      expect(nextFlight(flights, NOW)?.id).toBe(4);
    });

    it('keeps the flight in progress until its estimated arrival', () => {
      const flying = flight(1, at('2027-01-11', '11:00'), at('2027-01-11', '13:00'), { status: 'DEPARTED' });
      const later = flight(2, at('2027-01-11', '15:00'), at('2027-01-11', '17:00'));
      expect(nextFlight([later, flying], NOW)?.id).toBe(1);
      expect(isInFlight(flying)).toBe(true);
      expect(isInFlight(later)).toBe(false);
    });

    it('orders by estimated departure, delay included', () => {
      const delayed = flight(1, at('2027-01-12', '08:00'), at('2027-01-12', '10:00'), { delayMinutes: 180, status: 'DELAYED' });
      const onTime = flight(2, at('2027-01-12', '09:00'), at('2027-01-12', '11:00'));
      expect(nextFlight([delayed, onTime], NOW)?.id).toBe(2);
    });

    it('returns null when no flight is scheduled', () => {
      expect(nextFlight([], NOW)).toBeNull();
      expect(nextFlight([flight(1, at('2027-01-10', '08:00'), at('2027-01-10', '10:00'))], NOW)).toBeNull();
    });
  });

  describe('crewMate', () => {
    it('gives the other pilot of the crew', () => {
      const f = flight(1, at('2027-01-12', '08:00'), at('2027-01-12', '10:00'), {
        captain: { id: 1, fullName: 'Claire Martin' },
        firstOfficer: { id: 4, fullName: 'Lucas Petit' },
      });
      expect(crewMate(f, 1)).toEqual({ fullName: 'Lucas Petit', role: 'Copilote' });
      expect(crewMate(f, 4)).toEqual({ fullName: 'Claire Martin', role: 'Commandant de bord' });
    });

    it('is null while the other seat is free', () => {
      const f = flight(1, at('2027-01-12', '08:00'), at('2027-01-12', '10:00'), { captain: { id: 1, fullName: 'Claire Martin' } });
      expect(crewMate(f, 1)).toBeNull();
    });
  });

  describe('planned hours', () => {
    it('adds up the scheduled duration of the flights departing in the period, cancelled ones excluded', () => {
      const flights = [
        flight(1, at('2027-01-11', '08:00'), at('2027-01-11', '09:30')),
        flight(2, at('2027-01-17', '22:00'), at('2027-01-18', '01:00')), // dimanche soir : compte dans la semaine
        flight(3, at('2027-01-12', '08:00'), at('2027-01-12', '10:00'), { status: 'CANCELLED' }),
        flight(4, at('2027-01-18', '08:00'), at('2027-01-18', '10:00')), // semaine suivante
        flight(5, at('2027-01-13', '08:00'), at('2027-01-13', '10:00'), { delayMinutes: 60 }), // le retard ne compte pas
      ];
      const week = weekOf(NOW);
      expect(plannedHours(flights, week.start, week.end)).toEqual({ flights: 3, minutes: 90 + 180 + 120 });
      const month = monthOf(NOW);
      expect(plannedHours(flights, month.start, month.end)).toEqual({ flights: 4, minutes: 90 + 180 + 120 + 120 });
    });

    it('uses the week from Monday to Sunday and the calendar month', () => {
      const week = weekOf(new Date(at('2027-01-17', '23:00')));
      expect(new Date(week.start)).toEqual(new Date(at('2027-01-11', '00:00')));
      expect(new Date(week.end)).toEqual(new Date(at('2027-01-18', '00:00')));
      const month = monthOf(NOW);
      expect(new Date(month.start)).toEqual(new Date(at('2027-01-01', '00:00')));
      expect(new Date(month.end)).toEqual(new Date(at('2027-02-01', '00:00')));
    });

    it('formats minutes as hours', () => {
      expect(formatMinutes(0)).toBe('0 h');
      expect(formatMinutes(45)).toBe('45 min');
      expect(formatMinutes(120)).toBe('2 h');
      expect(formatMinutes(750)).toBe('12 h 30');
      expect(formatMinutes(65)).toBe('1 h 05');
      expect(delayLabel({ delayMinutes: 25 })).toBe('+25 min');
      expect(delayLabel({ delayMinutes: 0 })).toBe('');
    });
  });

  describe('pilotAlerts', () => {
    it('flags the cancelled and delayed flights of the next 7 days', () => {
      const alerts = pilotAlerts(
        [
          flight(1, at('2027-01-12', '08:00'), at('2027-01-12', '10:00'), { status: 'CANCELLED' }),
          flight(2, at('2027-01-13', '08:00'), at('2027-01-13', '10:00'), { status: 'DELAYED', delayMinutes: 25 }),
          flight(3, at('2027-01-25', '08:00'), at('2027-01-25', '10:00'), { status: 'CANCELLED' }), // trop loin
          flight(4, at('2027-01-10', '08:00'), at('2027-01-10', '10:00'), { status: 'CANCELLED' }), // passé
          flight(5, at('2027-01-14', '08:00'), at('2027-01-14', '10:00')), // à l'heure
        ],
        [],
        null,
        NOW,
      );
      expect(alerts.map((a) => [a.tone, a.flightId])).toEqual([
        ['danger', 1],
        ['warning', 2],
      ]);
      expect(alerts[0].message).toMatch(/^Le vol PL101 du .+ est annulé\.$/);
      expect(alerts[1].message).toMatch(/^Le vol PL102 du .+ est retardé de 25 min : départ estimé à \d\d:\d\d\.$/);
    });

    it('flags an expired or soon expiring medical check', () => {
      const expired = pilotAlerts([], [], pilot(1, { medicalExpiryDate: '2027-01-10' }), NOW);
      expect(expired).toEqual([{ tone: 'danger', message: 'Votre visite médicale a expiré le 10/01/2027.' }]);

      const soon = pilotAlerts([], [], pilot(1, { medicalExpiryDate: '2027-01-21' }), NOW);
      expect(soon).toEqual([{ tone: 'warning', message: 'Votre visite médicale expire dans 10 jours (le 21/01/2027).' }]);

      expect(pilotAlerts([], [], pilot(1, { medicalExpiryDate: '2027-06-30' }), NOW)).toEqual([]);
    });

    it('counts the pending requests, after the more urgent alerts', () => {
      const alerts = pilotAlerts(
        [flight(1, at('2027-01-12', '08:00'), at('2027-01-12', '10:00'), { status: 'CANCELLED' })],
        [request(1, 'PENDING'), request(2, 'PENDING'), request(3, 'APPROVED')],
        pilot(1),
        NOW,
      );
      expect(alerts.map((a) => a.tone)).toEqual(['danger', 'info']);
      expect(alerts[1].message).toBe('2 demandes en attente de réponse.');
      expect(pilotAlerts([], [request(1, 'PENDING')], null, NOW)[0].message).toBe('1 demande en attente de réponse.');
    });

    it('has no alert when everything is fine', () => {
      expect(pilotAlerts([], [request(1, 'REJECTED')], pilot(1), NOW)).toEqual([]);
    });
  });
});
