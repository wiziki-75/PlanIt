import { Fare } from '../../core/api/api.models';
import {
  availableClasses,
  fareConflicts,
  loadFactor,
  remainingSeats,
  revenue,
  seatsSold,
  sortFares,
} from './fare.rules';

function fare(overrides: Partial<Fare>): Fare {
  return { id: 1, flightId: 7, flightNumber: 'PL101', cabinClass: 'ECONOMY', price: 100, seatsSold: 100, ...overrides };
}

const ECONOMY = fare({ id: 1, cabinClass: 'ECONOMY', price: 99.9, seatsSold: 150 });
const BUSINESS = fare({ id: 2, cabinClass: 'BUSINESS', price: 350, seatsSold: 20 });
const FARES = [ECONOMY, BUSINESS];

describe('fare rules', () => {
  it('sorts the fares in the cabin order', () => {
    expect(sortFares(FARES).map((f) => f.cabinClass)).toEqual(['BUSINESS', 'ECONOMY']);
  });

  it('proposes only the classes without a fare, keeping the class of the edited fare', () => {
    expect(availableClasses(FARES)).toEqual(['FIRST', 'PREMIUM_ECONOMY']);
    expect(availableClasses(FARES, 2)).toEqual(['FIRST', 'BUSINESS', 'PREMIUM_ECONOMY']);
    expect(availableClasses([])).toEqual(['FIRST', 'BUSINESS', 'PREMIUM_ECONOMY', 'ECONOMY']);
  });

  it('counts the seats sold and the seats left', () => {
    expect(seatsSold(FARES)).toBe(170);
    expect(seatsSold(FARES, 1)).toBe(20);
    expect(remainingSeats(186, FARES)).toBe(16);
    expect(remainingSeats(186, FARES, 1)).toBe(166);
    expect(remainingSeats(null, FARES)).toBeNull();
  });

  it('computes the revenue and the load factor', () => {
    expect(revenue(FARES)).toBeCloseTo(150 * 99.9 + 20 * 350);
    expect(revenue([])).toBe(0);
    expect(loadFactor(186, FARES)).toBe(91);
    expect(loadFactor(null, FARES)).toBeNull();
  });

  it('accepts a fare that fits in the aircraft', () => {
    expect(fareConflicts({ cabinClass: 'FIRST', price: 900, seatsSold: 16 }, FARES, 186)).toEqual([]);
  });

  it('refuses a second fare for the same class', () => {
    expect(fareConflicts({ cabinClass: 'ECONOMY', price: 50, seatsSold: 1 }, FARES, 186)).toEqual([
      { code: 'DUPLICATE_CLASS', message: 'La classe Économique a déjà un tarif sur ce vol.' },
    ]);
    expect(fareConflicts({ id: 1, cabinClass: 'ECONOMY', price: 50, seatsSold: 1 }, FARES, 186)).toEqual([]);
  });

  it('refuses more seats sold than seats on board', () => {
    expect(fareConflicts({ cabinClass: 'FIRST', price: 900, seatsSold: 17 }, FARES, 186)).toEqual([
      { code: 'OVER_CAPACITY', message: "187 places vendues pour 186 sièges dans l'avion : il en reste 16 à vendre." },
    ]);
  });

  it('counts the edited fare only once', () => {
    expect(fareConflicts({ id: 1, cabinClass: 'ECONOMY', price: 99.9, seatsSold: 166 }, FARES, 186)).toEqual([]);
    expect(fareConflicts({ id: 1, cabinClass: 'ECONOMY', price: 99.9, seatsSold: 167 }, FARES, 186)).toHaveLength(1);
  });

  it('does not limit the seats without an aircraft', () => {
    expect(fareConflicts({ cabinClass: 'FIRST', price: 900, seatsSold: 1000 }, FARES, null)).toEqual([]);
  });
});
