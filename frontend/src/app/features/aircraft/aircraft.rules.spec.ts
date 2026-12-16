import { FormControl, FormGroup } from '@angular/forms';
import { Aircraft, Flight } from '../../core/api/api.models';
import { DEFAULT_FILTERS, endAfterStart, filterAircraft, sortAircraft, upcomingFlights } from './aircraft.rules';

function aircraft(overrides: Partial<Aircraft>): Aircraft {
  return {
    id: 1,
    registration: 'F-PLA1',
    aircraftType: { id: 1, name: 'A320neo', manufacturer: 'Airbus', seatCount: 180 },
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

function flight(id: number, departure: string, status: Flight['status'] = 'SCHEDULED'): Flight {
  return {
    id,
    flightNumber: `PL${id}`,
    departureAirport: { id: 1, iataCode: 'CDG', city: 'Paris', timezone: 'Europe/Paris' },
    arrivalAirport: { id: 2, iataCode: 'NCE', city: 'Nice', timezone: 'Europe/Paris' },
    scheduledDeparture: departure,
    scheduledArrival: departure,
    delayMinutes: 0,
    estimatedDeparture: departure,
    estimatedArrival: departure,
    aircraft: null,
    captain: null,
    firstOfficer: null,
    status,
  };
}

const A320 = aircraft({ id: 1, registration: 'F-PLA1', flightHours: 3000 });
const ATR = aircraft({
  id: 2,
  registration: 'F-PLB2',
  aircraftType: { id: 2, name: 'ATR 72', manufacturer: 'ATR', seatCount: 70 },
  manufacturer: 'ATR',
  model: 'ATR 72',
  seatCapacity: 70,
  flightHours: 500,
  status: 'IN_MAINTENANCE',
});
const RETIRED = aircraft({ id: 3, registration: 'F-OLD3', active: false, status: 'OUT_OF_SERVICE' });
const FLEET = [A320, ATR, RETIRED];

describe('aircraft rules', () => {
  it('shows only active aircraft by default', () => {
    expect(filterAircraft(FLEET, DEFAULT_FILTERS)).toEqual([A320, ATR]);
    expect(filterAircraft(FLEET, { ...DEFAULT_FILTERS, fleet: 'inactive' })).toEqual([RETIRED]);
    expect(filterAircraft(FLEET, { ...DEFAULT_FILTERS, fleet: 'all' })).toHaveLength(3);
  });

  it('searches by registration or model, ignoring case', () => {
    expect(filterAircraft(FLEET, { ...DEFAULT_FILTERS, search: 'plb' })).toEqual([ATR]);
    expect(filterAircraft(FLEET, { ...DEFAULT_FILTERS, search: 'airbus' })).toEqual([A320]);
  });

  it('filters by type and availability', () => {
    expect(filterAircraft(FLEET, { ...DEFAULT_FILTERS, typeId: 2 })).toEqual([ATR]);
    expect(filterAircraft(FLEET, { ...DEFAULT_FILTERS, status: 'IN_MAINTENANCE' })).toEqual([ATR]);
  });

  it('sorts by a column in both directions', () => {
    expect(sortAircraft(FLEET, { column: 'flightHours', direction: 'asc' }).map((a) => a.id)).toEqual([2, 3, 1]);
    expect(sortAircraft(FLEET, { column: 'registration', direction: 'desc' }).map((a) => a.id)).toEqual([2, 1, 3]);
    expect(sortAircraft(FLEET, { column: 'registration', direction: '' })).toBe(FLEET);
  });

  it('keeps only upcoming flights that are not cancelled', () => {
    const now = new Date('2026-12-14T12:00:00Z');
    const flights = [
      flight(1, '2026-12-14T10:00:00Z'),
      flight(2, '2026-12-16T08:00:00Z'),
      flight(3, '2026-12-15T08:00:00Z', 'CANCELLED'),
      flight(4, '2026-12-15T08:00:00Z'),
    ];
    expect(upcomingFlights(flights, now).map((f) => f.id)).toEqual([4, 2]);
  });

  it('refuses a maintenance that ends before or when it starts', () => {
    const form = new FormGroup(
      { start: new FormControl('2026-12-20T08:00'), end: new FormControl('2026-12-20T08:00') },
      { validators: endAfterStart('start', 'end') },
    );
    expect(form.hasError('endBeforeStart')).toBe(true);
    form.controls.end.setValue('2026-12-19T08:00');
    expect(form.hasError('endBeforeStart')).toBe(true);
    form.controls.end.setValue('2026-12-21T08:00');
    expect(form.valid).toBe(true);
  });
});
