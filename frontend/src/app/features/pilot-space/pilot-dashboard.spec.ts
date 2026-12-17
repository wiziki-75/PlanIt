import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CrewRequest, Flight, Me, UserProfile } from '../../core/api/api.models';
import { flight } from '../planning/planning.testing';
import { PilotDashboard } from './pilot-dashboard';

const HOUR = 3_600_000;

const ME: Me = {
  username: 'claire.martin',
  email: 'claire.martin@planit.demo',
  firstName: 'Claire',
  lastName: 'Martin',
  roles: ['PILOT'],
  userId: 3,
  pilotId: 1,
};

const PROFILE: UserProfile = {
  id: 3,
  firstName: 'Claire',
  lastName: 'Martin',
  email: 'claire.martin@planit.demo',
  role: 'PILOT',
  pilot: { birthDate: '1985-01-01', rank: 'CAPTAIN', medicalExpiryDate: '2099-12-31', flightHours: 8450, qualifications: ['A320'] },
};

/** Vol qui part dans `hours` heures et dure 2 h. */
function flightIn(id: number, hours: number, overrides: Partial<Flight> = {}): Flight {
  const departure = new Date(Date.now() + hours * HOUR).toISOString();
  const arrival = new Date(Date.now() + (hours + 2) * HOUR).toISOString();
  return flight(id, departure, arrival, { captain: { id: 1, fullName: 'Claire Martin' }, ...overrides });
}

describe('PilotDashboard', () => {
  let http: HttpTestingController;

  async function setup(data: { me?: Me; flights?: Flight[]; requests?: CrewRequest[] } = {}) {
    TestBed.configureTestingModule({
      imports: [PilotDashboard],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PilotDashboard);
    http.expectOne('/api/me').flush(data.me ?? ME);
    http.expectOne('/api/me/profile').flush(PROFILE);
    http.expectOne((req) => req.url === '/api/flights' && req.params.has('from')).flush(data.flights ?? []);
    http.expectOne('/api/crew-requests').flush(data.requests ?? []);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  afterEach(() => http.verify());

  it('shows the next flight with its route, aircraft and crew', async () => {
    const html = await setup({
      flights: [
        flightIn(1, 30, { flightNumber: 'PL102' }),
        flightIn(2, 5, { flightNumber: 'PL101', firstOfficer: { id: 4, fullName: 'Lucas Petit' } }),
      ],
    });
    const card = html.querySelector('.next-flight')!.textContent!;
    expect(card).toContain('Prochain vol');
    expect(card).toContain('PL101');
    expect(card).not.toContain('PL102');
    expect(card).toContain('CDG');
    expect(card).toContain('NCE');
    expect(card).toContain('F-PLA1 · A320neo');
    expect(card).toContain('Commandant de bord');
    expect(card).toContain('Lucas Petit');
    expect(html.textContent).toContain('Bonjour Claire');
    expect(html.querySelector('.next-flight a.flight-number')?.getAttribute('href')).toBe('/flights/2');
  });

  it('flags a delayed next flight and a cancelled one', async () => {
    const html = await setup({
      flights: [
        flightIn(1, 3, { flightNumber: 'PL101', status: 'CANCELLED' }),
        flightIn(2, 6, { flightNumber: 'PL102', status: 'DELAYED', delayMinutes: 40 }),
      ],
    });
    expect(html.querySelector('.next-flight .flight-number')?.textContent).toBe('PL102');
    expect(html.querySelector('.next-flight .delay')?.textContent).toContain('+40 min');
    const alerts = [...html.querySelectorAll('.alert')].map((a) => a.textContent);
    expect(alerts[0]).toContain('PL101');
    expect(alerts[0]).toContain('annulé');
    expect(alerts[1]).toContain('PL102');
    expect(alerts[1]).toContain('retardé de 40 min');
    expect(html.querySelector('.alert a')?.getAttribute('href')).toBe('/flights/1');
  });

  it('shows a flight in progress', async () => {
    const html = await setup({ flights: [flightIn(1, -1, { status: 'DEPARTED' })] });
    expect(html.querySelector('.next-flight h2')?.textContent).toContain('Vol en cours');
    expect(html.querySelector('.next-flight')?.textContent).toContain('En vol');
  });

  it('says when no flight is scheduled', async () => {
    const html = await setup({ flights: [] });
    expect(html.querySelector('.next-flight')?.textContent).toContain("Aucun vol n'est prévu pour vous");
    expect(html.querySelector('.hours')?.textContent).toContain('aucun vol prévu');
    expect(html.querySelector('.hours')?.textContent).toMatch(/8\s450 h/);
  });

  it('explains an account without a pilot profile', async () => {
    const html = await setup({ me: { ...ME, pilotId: null } });
    expect(html.textContent).toContain("n'est pas encore relié à une fiche pilote");
    expect(html.querySelector('.next-flight')).toBeNull();
  });
});
