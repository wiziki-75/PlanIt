import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { CrewRequest, Flight, Me } from '../../core/api/api.models';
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

const ME: Me = {
  username: 'claire.martin',
  email: 'claire.martin@planit.demo',
  firstName: 'Claire',
  lastName: 'Martin',
  roles: ['PILOT'],
  userId: 3,
  pilotId: 1,
};

function issue(id: number, overrides: Partial<CrewRequest> = {}): CrewRequest {
  return {
    id,
    pilot: { id: 1, fullName: 'Claire Martin' },
    flight: { id: 7, flightNumber: 'PL101', scheduledDeparture: FLIGHT.scheduledDeparture },
    type: 'FLIGHT_ISSUE',
    startDate: '2026-12-12',
    endDate: '2026-12-12',
    message: 'Climatisation en panne',
    status: 'PENDING',
    createdAt: '2026-12-10T09:00:00Z',
    ...overrides,
  };
}

describe('FlightDetail', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<FlightDetail>;

  async function setup(
    response: Flight | { status: number },
    roles: AppRole[] = ['pilot'],
    options: { me?: Me; requests?: CrewRequest[] } = {},
  ) {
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
    fixture = TestBed.createComponent(FlightDetail);
    fixture.componentRef.setInput('id', '7');
    fixture.detectChanges();
    if (roles.includes('pilot')) http.expectOne('/api/me').flush(options.me ?? ME);
    const req = http.expectOne('/api/flights/7');
    if ('id' in response) {
      req.flush(response);
      http.expectOne('/api/crew-requests').flush(options.requests ?? []);
    } else {
      req.flush({ detail: 'Not found' }, { status: response.status, statusText: 'Error' });
    }
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  const reportButton = (html: HTMLElement) =>
    [...html.querySelectorAll('button')].find((b) => b.textContent?.includes('Signaler un problème'));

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

  it('lets a crew member report an issue and lists it', async () => {
    const html = await setup(FLIGHT, ['pilot']);
    expect(html.querySelector('#issues-title')).toBeNull();

    const created = issue(9, { message: 'Retard du carburant' });
    const open = vi.spyOn(TestBed.inject(MatDialog), 'open').mockReturnValue({ afterClosed: () => of(created) } as never);
    reportButton(html)!.click();
    await fixture.whenStable();

    expect(open.mock.calls[0][1]?.data).toEqual({ pilotId: 1, flight: FLIGHT });
    expect(html.querySelector('#issues-title')).not.toBeNull();
    expect(html.querySelector('.issues')?.textContent).toContain('Retard du carburant');
    expect(html.querySelector('.issues')?.textContent).toContain('En attente');
  });

  it('does not offer the report to a pilot who is not on the crew, nor to a planner', async () => {
    expect(reportButton(await setup(FLIGHT, ['pilot'], { me: { ...ME, pilotId: 2 } }))).toBeUndefined();
    TestBed.resetTestingModule();
    expect(reportButton(await setup(FLIGHT, ['planner']))).toBeUndefined();
  });

  it('shows the issues reported on this flight only, the latest first', async () => {
    const html = await setup(FLIGHT, ['planner'], {
      requests: [
        issue(1, { message: 'Ancien', createdAt: '2026-12-01T09:00:00Z', status: 'APPROVED' }),
        issue(2, { message: 'Récent', createdAt: '2026-12-11T09:00:00Z' }),
        issue(3, { message: 'Autre vol', flight: { id: 8, flightNumber: 'PL102', scheduledDeparture: FLIGHT.scheduledDeparture } }),
        issue(4, { message: 'Retrait', type: 'FLIGHT_WITHDRAWAL' }),
      ],
    });
    const messages = [...html.querySelectorAll('.issue-message')].map((m) => m.textContent);
    expect(messages).toEqual(['Récent', 'Ancien']);
    expect(html.querySelector('.issues')?.textContent).toContain('Acceptée');
  });
});
