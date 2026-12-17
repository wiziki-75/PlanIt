import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Flight } from '../../core/api/api.models';
import { AppRole } from '../../core/auth/auth.config';
import { AuthService } from '../../core/auth/auth.service';
import { fakeAuthService } from '../../core/auth/auth.testing';
import { FlightDetail } from './flight-detail';

const FLIGHT: Flight = {
  id: 7,
  flightNumber: 'PL101',
  departureAirport: { id: 1, iataCode: 'CDG', city: 'Paris', timezone: 'Europe/Paris' },
  arrivalAirport: { id: 2, iataCode: 'NCE', city: 'Nice', timezone: 'Europe/Paris' },
  scheduledDeparture: '2026-12-12T06:00:00Z',
  scheduledArrival: '2026-12-12T07:30:00Z',
  delayMinutes: 0,
  estimatedDeparture: '2026-12-12T06:00:00Z',
  estimatedArrival: '2026-12-12T07:30:00Z',
  aircraft: { id: 3, registration: 'F-PLA1', model: 'A320neo' },
  captain: { id: 1, fullName: 'Claire Martin' },
  firstOfficer: null,
  status: 'SCHEDULED',
};

describe('FlightDetail', () => {
  let http: HttpTestingController;

  async function setup(response: Flight | { status: number }, roles: AppRole[] = ['pilot']) {
    TestBed.configureTestingModule({
      imports: [FlightDetail],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: fakeAuthService({ roles }) },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(FlightDetail);
    fixture.componentRef.setInput('id', '7');
    fixture.detectChanges();
    const req = http.expectOne('/api/flights/7');
    if ('id' in response) {
      req.flush(response);
    } else {
      req.flush({ detail: 'Not found' }, { status: response.status, statusText: 'Error' });
    }
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  afterEach(() => http.verify());

  it('shows the route, the local times, the aircraft and the crew', async () => {
    const html = await setup(FLIGHT);
    expect(html.querySelector('h1')?.textContent).toContain('Vol PL101');
    expect(html.textContent).toContain('Paris (CDG) → Nice (NCE)');
    expect(html.textContent).toContain('Programmé');
    // 06:00 UTC le 12/12 = 07:00 à Paris (UTC+1).
    expect(html.textContent).toContain('sam. 12 déc., 07:00');
    expect(html.textContent).toContain('1 h 30');
    expect(html.textContent).toContain('F-PLA1');
    expect(html.textContent).toContain('Claire Martin');
    expect(html.textContent).toContain('Pas encore affecté'); // copilote
    expect(html.querySelector('.banner')).toBeNull();
  });

  it('sends a pilot back to their space, without a link to the fleet', async () => {
    const html = await setup(FLIGHT, ['pilot']);
    expect(html.querySelector('a.back')?.getAttribute('href')).toBe('/my-space');
    expect(html.querySelector('a[href="/aircraft/3"]')).toBeNull();
  });

  it('lets a planner open the aircraft', async () => {
    const html = await setup(FLIGHT, ['planner']);
    expect(html.querySelector('a.back')?.getAttribute('href')).toBe('/flights');
    expect(html.querySelector('a[href="/aircraft/3"]')?.textContent).toContain('F-PLA1');
  });

  it('flags a delayed flight with its estimated times', async () => {
    const html = await setup({
      ...FLIGHT,
      status: 'DELAYED',
      delayMinutes: 45,
      estimatedDeparture: '2026-12-12T06:45:00Z',
      estimatedArrival: '2026-12-12T08:15:00Z',
    });
    expect(html.querySelector('.banner.warning')?.textContent).toContain('Vol retardé de 45 min : départ estimé à 07:45');
    expect(html.textContent).toContain('Estimée sam. 12 déc., 09:15 (+45 min)');
  });

  it('flags a cancelled flight', async () => {
    const html = await setup({ ...FLIGHT, status: 'CANCELLED' });
    expect(html.querySelector('.banner.danger')?.textContent).toContain('Ce vol est annulé.');
    expect(html.textContent).toContain('Annulé');
  });

  it('explains a flight that is not one of the pilot’s', async () => {
    const html = await setup({ status: 404 });
    expect(html.textContent).toContain('ne fait pas partie de vos vols');
  });

  it('offers to retry when the API fails', async () => {
    const html = await setup({ status: 500 });
    expect(html.textContent).toContain("n'a pas pu être chargé");
    expect(html.textContent).toContain('Réessayer');
  });
});
