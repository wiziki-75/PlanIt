import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CrewRequest, Flight } from '../../core/api/api.models';
import { at, flight } from '../planning/planning.testing';
import { MyPlanning } from './my-planning';

/** Mercredi 13 janvier 2027, midi. */
const NOW = new Date(at('2027-01-13', '12:00'));

const LEAVE: CrewRequest = {
  id: 1,
  pilot: { id: 1, fullName: 'Claire Martin' },
  flight: null,
  type: 'LEAVE',
  startDate: '2027-01-15',
  endDate: '2027-01-15',
  message: null,
  status: 'APPROVED',
  createdAt: '2027-01-01T10:00:00Z',
};

const FLIGHTS: Flight[] = [
  flight(1, at('2027-01-13', '08:00'), at('2027-01-13', '09:30'), { flightNumber: 'PL101' }),
  flight(2, at('2027-01-14', '10:00'), at('2027-01-14', '12:00'), { flightNumber: 'PL102', status: 'CANCELLED' }),
];

describe('MyPlanning', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<MyPlanning>;

  beforeEach(async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    TestBed.configureTestingModule({
      imports: [MyPlanning],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MyPlanning);
    http.expectOne('/api/crew-requests').flush([LEAVE]);
    await flushFlights(FLIGHTS);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  /** Répond au chargement des vols de la période affichée et renvoie ses paramètres. */
  async function flushFlights(flights: Flight[]) {
    TestBed.tick();
    const req = http.expectOne((r) => r.url === '/api/flights');
    req.flush(flights);
    await fixture.whenStable();
    return { from: req.request.params.get('from'), to: req.request.params.get('to') };
  }

  const html = () => fixture.nativeElement as HTMLElement;
  const button = (label: string) =>
    [...html().querySelectorAll<HTMLElement>('button, mat-button-toggle button')].find((b) =>
      (b.getAttribute('aria-label') ?? b.textContent ?? '').includes(label),
    )!;

  it('shows the week of today with the flights and the absences of each day', () => {
    expect(html().querySelector('app-page-header')?.textContent).toContain('Semaine du 11 au 17 janvier 2027');
    const days = [...html().querySelectorAll('.day')];
    expect(days.length).toBe(7);

    const wednesday = days[2];
    expect(wednesday.classList).toContain('today');
    expect(wednesday.textContent).toContain('PL101');
    expect(wednesday.textContent).toContain('CDG → NCE');
    expect(wednesday.querySelector('a.flight')?.getAttribute('href')).toBe('/flights/1');

    expect(days[3].querySelector('a.flight')?.classList).toContain('cancelled');
    expect(days[4].textContent).toContain('Congé');
    expect(days[0].textContent).toContain('Aucun vol');
    // Le vol annulé ne compte pas.
    expect(html().querySelector('.summary')?.textContent).toContain('1 vol prévu · 1 h 30 de vol');
  });

  it('loads the next week', async () => {
    button('Semaine suivante').click();
    const params = await flushFlights([]);
    expect(params.from).toBe(new Date(at('2027-01-18', '00:00')).toISOString());
    expect(params.to).toBe(new Date(at('2027-01-25', '00:00')).toISOString());
    expect(html().querySelector('app-page-header')?.textContent).toContain('Semaine du 18 au 24 janvier 2027');
    expect(html().querySelector('.summary')?.textContent).toContain('Aucun vol prévu');
  });

  it('shows the month as a calendar, and opens the week of a chosen day', async () => {
    button('Mois').click();
    const params = await flushFlights(FLIGHTS);
    expect(params.from).toBe(new Date(at('2026-12-28', '00:00')).toISOString());
    expect(params.to).toBe(new Date(at('2027-02-01', '00:00')).toISOString());
    expect(html().querySelector('app-page-header')?.textContent).toContain('Janvier 2027');

    const cells = [...html().querySelectorAll<HTMLButtonElement>('.cell')];
    expect(cells.length).toBe(35);
    expect(cells.filter((c) => c.classList.contains('outside')).length).toBe(4);
    const wednesday = cells.find((c) => c.getAttribute('aria-label')?.startsWith('mercredi 13 janvier'))!;
    expect(wednesday.textContent).toContain('PL101');
    expect(cells.find((c) => c.classList.contains('absent'))?.getAttribute('aria-label')).toContain('Congé');

    // Retour à la semaine du jour choisi : déjà dans les vols du mois, mais la période change.
    cells.find((c) => c.getAttribute('aria-label')?.startsWith('mercredi 27 janvier'))!.click();
    await flushFlights([]);
    expect(html().querySelector('app-page-header')?.textContent).toContain('Semaine du 25 au 31 janvier 2027');
  });
});
