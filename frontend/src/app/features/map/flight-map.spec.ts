import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Airport, Flight } from '../../core/api/api.models';
import { FlightMap } from './flight-map';

const AIRPORTS: Airport[] = [
  { id: 1, iataCode: 'CDG', name: 'Paris CDG', city: 'Paris', country: 'France', timezone: 'Europe/Paris', latitude: 49, longitude: 2.5 },
  { id: 2, iataCode: 'JFK', name: 'JFK', city: 'New York', country: 'USA', timezone: 'America/New_York', latitude: 40.6, longitude: -73.8 },
];

function flight(overrides: Partial<Flight>): Flight {
  const now = Date.now();
  return {
    id: 1,
    flightNumber: 'PL951',
    departureAirport: { id: 1, iataCode: 'CDG', city: 'Paris', timezone: 'Europe/Paris' },
    arrivalAirport: { id: 2, iataCode: 'JFK', city: 'New York', timezone: 'America/New_York' },
    scheduledDeparture: new Date(now - 3_600_000).toISOString(),
    scheduledArrival: new Date(now + 3_600_000).toISOString(),
    delayMinutes: 0,
    estimatedDeparture: new Date(now - 3_600_000).toISOString(),
    estimatedArrival: new Date(now + 3_600_000).toISOString(),
    aircraft: { id: 1, registration: 'F-PLC1', model: 'A350-900' },
    captain: null,
    firstOfficer: null,
    status: 'DEPARTED',
    ...overrides,
  };
}

describe('FlightMap', () => {
  let http: HttpTestingController;

  function render(flights: Flight[] | null) {
    TestBed.configureTestingModule({
      imports: [FlightMap],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(FlightMap);
    fixture.detectChanges();
    http.expectOne('/api/airports').flush(AIRPORTS);
    http.expectOne('/api/flights').flush(flights, flights ? {} : { status: 500, statusText: 'Server Error' });
    return fixture;
  }

  const text = (f: { nativeElement: unknown }) => (f.nativeElement as HTMLElement).textContent ?? '';

  it('always says that the positions are simulated', async () => {
    const fixture = render([]);
    await fixture.whenStable();
    expect(text(fixture)).toContain('Positions simulées');
  });

  it('shows a message when no flight is in the air', async () => {
    const fixture = render([flight({ status: 'SCHEDULED' }), flight({ id: 2, status: 'ARRIVED' })]);
    await fixture.whenStable();
    expect(text(fixture)).toContain('Aucun vol en cours pour le moment');
    expect(text(fixture)).toContain('0 vol(s) en cours');
  });

  it('counts only the flights in the air and hides the message', async () => {
    const fixture = render([flight({}), flight({ id: 2, flightNumber: 'PL101', status: 'SCHEDULED' })]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text(fixture)).toContain('1 vol(s) en cours');
    expect(text(fixture)).not.toContain('Aucun vol en cours');
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.plane-icon')).toHaveLength(1);
  });

  it('shows an error state when the API fails', async () => {
    const fixture = render(null);
    await fixture.whenStable();
    expect(text(fixture)).toContain("n'ont pas pu être chargés");
  });
});
