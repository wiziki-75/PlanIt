import { Airport, Flight, RadarPosition } from '../../core/api/api.models';
import { bearing, destination, distanceKm, flightProgress, formatLocalTime, interpolate, liveFlights, route } from './map.rules';

const CDG: Airport = { id: 1, iataCode: 'CDG', name: 'Paris CDG', city: 'Paris', country: 'France',
  timezone: 'Europe/Paris', latitude: 49.009722, longitude: 2.547778 };
const JFK: Airport = { id: 2, iataCode: 'JFK', name: 'JFK', city: 'New York', country: 'États-Unis',
  timezone: 'America/New_York', latitude: 40.639722, longitude: -73.778889 };

function flight(overrides: Partial<Flight> = {}): Flight {
  return {
    id: 1,
    flightNumber: 'PL951',
    departureAirport: { id: 1, iataCode: 'CDG', city: 'Paris' },
    arrivalAirport: { id: 2, iataCode: 'JFK', city: 'New York' },
    scheduledDeparture: '2026-12-15T10:00:00Z',
    scheduledArrival: '2026-12-15T14:00:00Z',
    delayMinutes: 0,
    estimatedDeparture: '2026-12-15T10:00:00Z',
    estimatedArrival: '2026-12-15T14:00:00Z',
    aircraft: { id: 1, registration: 'F-PLC1', model: 'A350-900' },
    captain: null,
    firstOfficer: null,
    status: 'DEPARTED',
    ...overrides,
  };
}

const at = (time: string) => new Date(`2026-12-15T${time}:00Z`);

describe('flightProgress', () => {
  it('is the share of the flight time already elapsed', () => {
    expect(flightProgress(flight(), at('10:00'))).toBe(0);
    expect(flightProgress(flight(), at('11:00'))).toBeCloseTo(0.25);
    expect(flightProgress(flight(), at('12:00'))).toBeCloseTo(0.5);
  });

  it('is null for flights that are not in the air', () => {
    expect(flightProgress(flight({ status: 'SCHEDULED' }), at('12:00'))).toBeNull();
    expect(flightProgress(flight({ status: 'BOARDING' }), at('12:00'))).toBeNull();
    expect(flightProgress(flight({ status: 'ARRIVED' }), at('12:00'))).toBeNull();
    expect(flightProgress(flight({ status: 'CANCELLED' }), at('12:00'))).toBeNull();
  });

  it('is null outside the flight time even when the status says departed', () => {
    expect(flightProgress(flight(), at('09:59'))).toBeNull();
    expect(flightProgress(flight(), at('14:00'))).toBeNull();
  });

  it('takes the delay into account', () => {
    const delayed = flight({ delayMinutes: 60, estimatedDeparture: '2026-12-15T11:00:00Z', estimatedArrival: '2026-12-15T15:00:00Z' });
    expect(flightProgress(delayed, at('11:00'))).toBe(0);
    expect(flightProgress(delayed, at('13:00'))).toBeCloseTo(0.5);
    expect(flightProgress(delayed, at('14:30'))).toBeCloseTo(0.875);
  });

  it('falls back to scheduled times plus the delay when estimated times are missing', () => {
    const delayed = flight({ delayMinutes: 60, estimatedDeparture: undefined as never, estimatedArrival: undefined as never });
    expect(flightProgress(delayed, at('10:30'))).toBeNull();
    expect(flightProgress(delayed, at('13:00'))).toBeCloseTo(0.5);
  });
});

describe('interpolate and bearing', () => {
  it('returns the airports at the ends and a point in between', () => {
    const start = { lat: CDG.latitude!, lng: CDG.longitude! };
    const end = { lat: JFK.latitude!, lng: JFK.longitude! };
    expect(interpolate(start, end, 0).lat).toBeCloseTo(start.lat, 4);
    expect(interpolate(start, end, 1).lng).toBeCloseTo(end.lng, 4);
    const middle = interpolate(start, end, 0.5);
    expect(middle.lng).toBeGreaterThan(end.lng);
    expect(middle.lng).toBeLessThan(start.lng);
    // Un grand cercle Paris - New York passe plus au nord que la ligne droite sur la carte.
    expect(middle.lat).toBeGreaterThan((start.lat + end.lat) / 2);
  });

  it('computes the heading towards the destination', () => {
    expect(bearing({ lat: 0, lng: 0 }, { lat: 10, lng: 0 })).toBeCloseTo(0);
    expect(bearing({ lat: 0, lng: 0 }, { lat: 0, lng: 10 })).toBeCloseTo(90);
    expect(bearing({ lat: 10, lng: 0 }, { lat: 0, lng: 0 })).toBeCloseTo(180);
    expect(bearing({ lat: 0, lng: 10 }, { lat: 0, lng: 0 })).toBeCloseTo(270);
  });

  it('draws the route from one airport to the other', () => {
    const points = route({ lat: 49, lng: 2.5 }, { lat: 40.6, lng: -73.8 }, 10);
    expect(points).toHaveLength(11);
    expect(points[0].lat).toBeCloseTo(49);
    expect(points[10].lng).toBeCloseTo(-73.8);
  });
});

describe('liveFlights', () => {
  it('keeps only the flights in the air and orients them towards their destination', () => {
    const live = liveFlights(
      [flight(), flight({ id: 2, flightNumber: 'PL101', status: 'SCHEDULED' })],
      [CDG, JFK],
      at('12:00'),
    );
    expect(live).toHaveLength(1);
    expect(live[0].flight.flightNumber).toBe('PL951');
    expect(live[0].progress).toBeCloseTo(0.5);
    // Paris -> New York : cap vers l'ouest.
    expect(live[0].heading).toBeGreaterThan(200);
    expect(live[0].heading).toBeLessThan(300);
  });

  it('skips a flight whose airport has no coordinates', () => {
    expect(liveFlights([flight()], [CDG, { ...JFK, latitude: null, longitude: null }], at('12:00'))).toEqual([]);
  });
});

describe('formatLocalTime', () => {
  it('shows the time in the time zone of the airport', () => {
    expect(formatLocalTime('2026-12-15T14:00:00Z', 'Europe/Paris')).toBe('15:00');
    expect(formatLocalTime('2026-12-15T14:00:00Z', 'America/New_York')).toBe('09:00');
  });
});

function radar(overrides: Partial<RadarPosition> = {}): RadarPosition {
  return {
    flightId: 1, flightNumber: 'PL951', callsign: 'AFR951',
    latitude: 55, longitude: -30, headingDegrees: 270, altitudeMeters: 11000, speedMetersPerSecond: 250,
    onGround: false, observedAt: '2026-12-15T12:00:00Z', source: 'OpenSky',
    ...overrides,
  };
}

describe('destination / distanceKm', () => {
  it('moves along the heading by the given distance', () => {
    const start = { lat: 10, lng: 20 };
    const end = destination(start, 90, 100);
    expect(distanceKm(start, end)).toBeCloseTo(100, 0);
    expect(end.lat).toBeCloseTo(10, 0);
    expect(end.lng).toBeGreaterThan(20);
  });
});

describe('liveFlights with radar', () => {
  it('prefers the real position and marks it as radar', () => {
    const [live] = liveFlights([flight()], [CDG, JFK], at('12:00'), [radar()]);
    expect(live.source).toBe('radar');
    expect(live.position).toEqual({ lat: 55, lng: -30 });
    expect(live.heading).toBe(270);
    expect(live.speedKmh).toBeCloseTo(900);
  });

  it('extrapolates the real position with speed and heading', () => {
    const [live] = liveFlights([flight()], [CDG, JFK], at('12:01'), [radar()]);
    expect(distanceKm({ lat: 55, lng: -30 }, live.position)).toBeCloseTo(15, 0);
  });

  it('ignores stale radar data and falls back to the simulation', () => {
    const [live] = liveFlights([flight()], [CDG, JFK], at('12:00'), [radar({ observedAt: '2026-12-15T11:00:00Z' })]);
    expect(live.source).toBe('simulated');
  });

  it('ignores a radar position on the ground', () => {
    const [live] = liveFlights([flight()], [CDG, JFK], at('12:00'), [radar({ onGround: true })]);
    expect(live.source).toBe('simulated');
  });

  it('shows a real position even outside the scheduled window', () => {
    const [live] = liveFlights([flight()], [CDG, JFK], at('15:00'), [radar({ observedAt: '2026-12-15T15:00:00Z' })]);
    expect(live.source).toBe('radar');
  });
});
