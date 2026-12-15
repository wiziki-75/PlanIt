import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import localeFr from '@angular/common/locales/fr';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Flight } from '../../core/api/api.models';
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

describe('FlightList', () => {
  beforeEach(() => {
    registerLocaleData(localeFr);
    TestBed.configureTestingModule({
      imports: [FlightList],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: 'fr-FR' },
      ],
    });
  });

  it('displays the flights returned by the API', async () => {
    const fixture = TestBed.createComponent(FlightList);
    TestBed.inject(HttpTestingController).expectOne('/api/flights').flush([FLIGHT]);
    await fixture.whenStable();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('PL101');
    expect(text).toContain('CDG → NCE');
    expect(text).toContain('Claire Martin');
    // 06:00 UTC le 12/12 = 07:00 à Paris (UTC+1).
    expect(text).toContain('sam. 12 déc., 07:00');
    expect(text).toContain('Heure locale CDG · UTC+1');
    expect(text).toContain('Programmé');
  });

  it('shows an empty state when the API fails', async () => {
    const fixture = TestBed.createComponent(FlightList);
    TestBed.inject(HttpTestingController)
      .expectOne('/api/flights')
      .flush(null, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain("n'ont pas pu être chargés");
  });
});
