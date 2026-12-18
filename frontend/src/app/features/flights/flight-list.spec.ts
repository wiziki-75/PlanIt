import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import localeFr from '@angular/common/locales/fr';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HttpRequest } from '@angular/common/http';
import { Aircraft, Airport, Flight } from '../../core/api/api.models';
import { AppRole } from '../../core/auth/auth.config';
import { AuthService } from '../../core/auth/auth.service';
import { fakeAuthService } from '../../core/auth/auth.testing';
import { FlightList } from './flight-list';

const FLIGHT: Flight = {
  id: 1,
  flightNumber: 'PL101',
  departureAirport: { id: 1, iataCode: 'CDG', city: 'Paris', timezone: 'Europe/Paris' },
  arrivalAirport: { id: 2, iataCode: 'NCE', city: 'Nice', timezone: 'Europe/Paris' },
  scheduledDeparture: '2026-12-12T06:00:00Z',
  scheduledArrival: '2026-12-12T07:30:00Z',
  delayMinutes: 0,
  estimatedDeparture: '2026-12-12T06:00:00Z',
  estimatedArrival: '2026-12-12T07:30:00Z',
  aircraft: { id: 1, registration: 'F-PLA1', model: 'A320neo' },
  captain: { id: 1, fullName: 'Claire Martin' },
  firstOfficer: null,
  status: 'SCHEDULED',
};

const AIRPORT: Airport = {
  id: 1,
  iataCode: 'CDG',
  name: 'Paris-Charles de Gaulle',
  city: 'Paris',
  country: 'France',
  timezone: 'Europe/Paris',
  latitude: 49.0097,
  longitude: 2.5479,
};

const AIRCRAFT = { id: 1, registration: 'F-PLA1', model: 'A320neo' } as Aircraft;

const isFlights = (req: HttpRequest<unknown>) => req.url === '/api/flights';

describe('FlightList', () => {
  let http: HttpTestingController;
  let roles: AppRole[];

  beforeEach(() => {
    roles = ['planner'];
    registerLocaleData(localeFr);
    TestBed.configureTestingModule({
      imports: [FlightList],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'fr-FR' },
        { provide: AuthService, useFactory: () => fakeAuthService({ roles }) },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  /** Crée la page et répond aux listes des filtres (avions, aéroports). */
  async function create() {
    const fixture = TestBed.createComponent(FlightList);
    TestBed.tick();
    http.expectOne('/api/aircraft').flush([AIRCRAFT]);
    http.expectOne('/api/airports').flush([AIRPORT]);
    if (!roles.includes('pilot')) http.expectOne('/api/pilots').flush([]);
    return fixture;
  }

  async function flushFlights(fixture: Awaited<ReturnType<typeof create>>, flights: Flight[] | null, status = 200) {
    TestBed.tick();
    const req = http.expectOne(isFlights);
    req.flush(flights, status === 200 ? {} : { status, statusText: 'Server Error' });
    await fixture.whenStable();
    return req.request;
  }

  const text = (fixture: Awaited<ReturnType<typeof create>>) => (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('displays the flights returned by the API at the local time of their airports', async () => {
    const fixture = await create();
    await flushFlights(fixture, [FLIGHT]);

    expect(text(fixture)).toContain('PL101');
    expect(text(fixture)).toContain('CDG → NCE');
    expect(text(fixture)).toContain('Claire Martin');
    expect(text(fixture)).toContain('Programmé');
    // 06:00 UTC le 12/12 = 07:00 à Paris (UTC+1).
    expect(text(fixture)).toContain('sam. 12 déc., 07:00');
    expect(text(fixture)).toContain('Heure locale CDG · UTC+1');
  });

  it('links each flight number to its detail page', async () => {
    const fixture = await create();
    await flushFlights(fixture, [FLIGHT]);
    const link = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('a.flight-link');
    expect(link?.getAttribute('href')).toBe('/flights/1');
    expect(link?.textContent).toContain('PL101');
  });

  it('loads the upcoming flights by default', async () => {
    const fixture = await create();
    const request = await flushFlights(fixture, []);

    const today = new Date();
    const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    expect(request.params.get('from')).toBe(midnight.toISOString());
    expect(request.params.keys()).toEqual(['from']);
    expect(text(fixture)).toContain('Aucun vol à venir');
  });

  it('reloads the flights from the API when a filter changes', async () => {
    const fixture = await create();
    await flushFlights(fixture, [FLIGHT]);

    const page = fixture.componentInstance as unknown as {
      setFilter(key: string, value: unknown): void;
      resetFilters(): void;
    };
    page.setFilter('status', 'CANCELLED');
    page.setFilter('airportId', 1);
    page.setFilter('aircraftId', 1);
    page.setFilter('from', '2026-12-20');
    page.setFilter('to', '2026-12-21');

    const request = await flushFlights(fixture, []);
    expect(request.params.get('status')).toBe('CANCELLED');
    expect(request.params.get('airportId')).toBe('1');
    expect(request.params.get('aircraftId')).toBe('1');
    expect(request.params.get('from')).toBe(new Date(2026, 11, 20).toISOString());
    expect(request.params.get('to')).toBe(new Date(2026, 11, 22).toISOString());
    expect(text(fixture)).toContain('Aucun vol ne correspond à ces critères');

    page.resetFilters();
    expect((await flushFlights(fixture, [FLIGHT])).params.keys()).toEqual(['from']);
    expect(text(fixture)).toContain('PL101');
  });

  it('keeps cancelled flights visible, set apart', async () => {
    const fixture = await create();
    await flushFlights(fixture, [{ ...FLIGHT, status: 'CANCELLED' }]);

    const row = (fixture.nativeElement as HTMLElement).querySelector('tr.cancelled');
    expect(row?.textContent).toContain('PL101');
    expect(row?.textContent).toContain('Annulé');
  });

  it('shows an empty state when the API fails', async () => {
    const fixture = await create();
    await flushFlights(fixture, null, 500);

    expect(text(fixture)).toContain("n'ont pas pu être chargés");
  });

  it('lets planners create and edit flights', async () => {
    const fixture = await create();
    await flushFlights(fixture, [FLIGHT]);

    const element = fixture.nativeElement as HTMLElement;
    const add = [...element.querySelectorAll('button')].find((b) => b.textContent?.includes('Nouveau vol'));
    expect(add?.disabled).toBe(false);
    expect(element.querySelector('[aria-label="Actions pour PL101"]')).not.toBeNull();
  });

  it('shows the flights read-only to pilots', async () => {
    roles = ['pilot'];
    const fixture = await create();
    await flushFlights(fixture, [FLIGHT]);

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).not.toContain('Nouveau vol');
    expect(element.querySelector('[aria-label="Actions pour PL101"]')).toBeNull();
  });
});
