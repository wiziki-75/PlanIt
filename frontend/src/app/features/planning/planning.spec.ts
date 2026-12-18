import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { NEVER, of } from 'rxjs';
import { NotificationService } from '../../core/notification/notification.service';
import { ConfirmDialogData } from '../../shared/components/confirm-dialog/confirm-dialog';
import { isoDay } from '../flights/flight-filters';
import { Planning } from './planning';
import { PlanningData } from './planning.issues';
import { loadWindow, periodOf, shiftDay } from './planning.rules';
import { aircraft, at, flight, maintenance, planningData } from './planning.testing';

const TODAY = isoDay(new Date());
const CREW = { captain: { id: 7, fullName: 'Claire Martin' }, firstOfficer: { id: 8, fullName: 'Hugo Bernard' } };

/** PL101 sur F-PLA1, PL102 à affecter, F-PLA2 libre, F-PLA3 en maintenance. */
function sample(): PlanningData {
  return planningData({
    aircraft: [aircraft(1), aircraft(2), aircraft(3)],
    flights: [
      flight(1, at(TODAY, '08:00'), at(TODAY, '10:00'), CREW),
      flight(2, at(TODAY, '12:00'), at(TODAY, '14:00'), { ...CREW, aircraft: null }),
    ],
    maintenances: [maintenance(1, 3, at(TODAY, '06:00'), at(TODAY, '20:00'))],
  });
}

describe('Planning', () => {
  let http: HttpTestingController;
  let openDialog: ReturnType<typeof vi.fn>;
  let success: ReturnType<typeof vi.fn>;
  let undoable: ReturnType<typeof vi.fn>;

  async function create(data: PlanningData = sample()) {
    openDialog = vi.fn();
    success = vi.fn();
    undoable = vi.fn(() => NEVER);
    TestBed.configureTestingModule({
      imports: [Planning],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialog, useValue: { open: openDialog } },
        { provide: NotificationService, useValue: { success, undoable, dismiss: vi.fn(), error: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(Planning);
    TestBed.tick();
    http.expectOne('/api/airports').flush([]);
    const page = { fixture, html: fixture.nativeElement as HTMLElement };
    await answer(page, data);
    return page;
  }

  type Page = Awaited<ReturnType<typeof create>>;

  /** Répond au chargement du planning et renvoie la requête des vols. */
  async function answer(page: { fixture: Page['fixture'] }, data: PlanningData): Promise<HttpRequest<unknown>> {
    TestBed.tick();
    const url = (path: string) => http.expectOne((r) => r.method === 'GET' && r.url === path);
    url('/api/aircraft').flush(data.aircraft);
    url('/api/pilots').flush(data.pilots);
    url('/api/maintenances').flush(data.maintenances);
    url('/api/crew-requests').flush(data.crewRequests);
    const flights = url('/api/flights');
    flights.flush(data.flights);
    await page.fixture.whenStable();
    return flights.request;
  }

  const row = (page: Page, label: string) => page.html.querySelector<HTMLElement>(`.row[aria-label="${label}"]`)!;
  const block = (page: Page, number: string) =>
    [...page.html.querySelectorAll<HTMLElement>('.block')].find((b) => b.textContent?.includes(number))!;
  const button = (page: Page, text: string) =>
    [...page.html.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === text || b.getAttribute('aria-label') === text,
    )!;

  async function drag(page: Page, number: string, target: string) {
    const fire = (element: HTMLElement, type: string) =>
      element.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
    fire(block(page, number), 'dragstart');
    fire(row(page, target), 'dragover');
    await page.fixture.whenStable();
    const verdict = row(page, target).querySelector('.verdict')?.textContent ?? '';
    fire(row(page, target), 'drop');
    TestBed.tick();
    return verdict;
  }

  afterEach(() => http.verify());

  it('shows one row per aircraft, the flights to assign, and blocks with the label of their status', async () => {
    const page = await create();
    expect([...page.html.querySelectorAll('.row')].map((r) => r.getAttribute('aria-label'))).toEqual([
      'Vols à affecter',
      'Avion F-PLA1',
      'Avion F-PLA2',
      'Avion F-PLA3',
    ]);
    expect(row(page, 'Vols à affecter').textContent).toContain('PL102');
    expect(row(page, 'Avion F-PLA1').textContent).toContain('Programmé');
    expect(row(page, 'Avion F-PLA3').textContent).toContain('Visite A');
    expect(row(page, 'Avion F-PLA3').textContent).toContain('Prévue');
    expect([...page.html.querySelectorAll('.tile strong')].map((e) => e.textContent)).toEqual(['2', '0', '2 / 3', '1']);
  });

  it('changes the day or the week, and comes back to today in one click', async () => {
    const page = await create();
    button(page, 'Jour suivant').click();
    const tomorrow = shiftDay(TODAY, 1);
    const request = await answer(page, planningData());
    expect(request.params.get('from')).toBe(loadWindow(periodOf(tomorrow, 'day')).from);
    expect(page.html.querySelector('.tile strong')?.textContent).toBe('0');

    button(page, 'Semaine').click();
    await answer(page, planningData());
    expect(page.html.querySelectorAll('.day').length).toBe(7);
    button(page, 'Semaine suivante').click();
    await answer(page, planningData());

    button(page, "Aujourd'hui").click();
    const back = await answer(page, sample());
    expect(back.params.get('from')).toBe(loadWindow(periodOf(TODAY, 'week')).from);
    expect(page.html.querySelector('.day.current')?.textContent).toContain(String(new Date().getDate()));
  });

  it('shows the indicators of another day of the week without reloading', async () => {
    const page = await create();
    button(page, 'Semaine').click();
    await answer(page, sample());

    const other = [...page.html.querySelectorAll<HTMLElement>('.day')].find((d) => !d.classList.contains('current'))!;
    other.click();
    await page.fixture.whenStable();
    expect(page.html.querySelector('.tile strong')?.textContent).toBe('0');
  });

  it('writes the reason of a conflict on the block and in the detail panel', async () => {
    const data = sample();
    data.maintenances = [maintenance(1, 1, at(TODAY, '07:00'), at(TODAY, '12:00'))];
    const page = await create(data);

    expect(block(page, 'PL101').querySelector('.reason')?.textContent).toContain('En maintenance');
    expect(block(page, 'PL101').getAttribute('aria-label')).toContain('Conflit : F-PLA1 est en maintenance');
    expect(page.html.querySelector('[aria-label="Alertes du jour"]')?.textContent).toContain('PL101');

    block(page, 'PL101').click();
    TestBed.tick();
    http.expectOne((r) => r.url === '/api/fares').flush([]);
    await page.fixture.whenStable();
    const panel = page.html.querySelector('app-flight-panel')!;
    expect(panel.textContent).toContain('Vol PL101');
    expect(panel.querySelector('.conflicts')?.textContent).toContain('F-PLA1 est en maintenance');
  });

  it('shows a warning on the block without blocking the flight', async () => {
    const data = sample();
    data.flights[0] = { ...data.flights[0], captain: null };
    const page = await create(data);
    const warned = block(page, 'PL101');
    expect(warned.querySelector('.reason')?.textContent).toContain('Équipage incomplet');
    expect(warned.classList).toContain('warning');
    expect(warned.classList).not.toContain('conflict');
    expect(warned.getAttribute('aria-label')).toContain('À surveiller : Il manque : commandant de bord.');

    warned.click();
    await page.fixture.whenStable();
    expect(page.html.querySelector('.warnings')?.textContent).toContain('commandant de bord');
    // Un autre avion n'y changerait rien.
    expect(page.html.querySelector('app-flight-panel')?.textContent).not.toContain('Avions possibles');
  });

  it('offers the possible aircraft of a flight to assign, and assigns one in a click', async () => {
    const page = await create();
    block(page, 'PL102').click();
    TestBed.tick();
    http.expectOne((r) => r.url === '/api/fares' && r.params.get('flightId') === '2').flush([{ seatsSold: 100 }]);
    await page.fixture.whenStable();
    const offers = [...page.html.querySelectorAll('app-flight-panel li')].map((li) => li.textContent);
    expect(offers.length).toBe(2);
    expect(offers[0]).toContain('F-PLA2');
    // F-PLA1 sera à Nice après PL101, et PL102 part de Paris.
    expect(offers[1]).toContain('F-PLA1');
    expect(offers[1]).toContain('Avion mal placé');

    button(page, 'Affecter F-PLA2').click();
    TestBed.tick();
    http.expectOne((r) => r.url === '/api/fares').flush([]);
    const request = http.expectOne('/api/flights/2/aircraft');
    expect(request.request.body).toEqual({ aircraftId: 2 });
    request.flush({ ...sample().flights[1], aircraft: { id: 2, registration: 'F-PLA2', model: 'A320neo' } });
    await page.fixture.whenStable();
    expect(row(page, 'Avion F-PLA2').textContent).toContain('PL102');
    expect(page.html.querySelector('app-flight-panel')?.textContent).not.toContain('Avions possibles');
  });

  it('keeps only the problems, then shows everything again', async () => {
    const page = await create();
    page.html.querySelector<HTMLInputElement>('app-planning-filters input[type=checkbox]')!.click();
    await page.fixture.whenStable();
    expect(page.html.querySelectorAll('.row').length).toBe(1);
    expect(row(page, 'Vols à affecter').textContent).toContain('PL102');
    expect(page.html.textContent).toContain('Aucun avion ne correspond aux filtres.');
    // Les indicateurs comptent toujours tous les vols.
    expect(page.html.querySelector('.tile strong')?.textContent).toBe('2');

    button(page, 'Réinitialiser').click();
    await page.fixture.whenStable();
    expect(page.html.querySelectorAll('.row').length).toBe(4);
  });

  it('moves a flight to another aircraft through the API', async () => {
    const page = await create();
    expect(await drag(page, 'PL101', 'Avion F-PLA2')).toContain('Possible');

    http.expectOne((r) => r.url === '/api/fares').flush([]);
    const request = http.expectOne('/api/flights/1/aircraft');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ aircraftId: 2 });
    const moved = { ...sample().flights[0], aircraft: { id: 2, registration: 'F-PLA2', model: 'A320neo' } };
    request.flush(moved);
    await page.fixture.whenStable();

    expect(row(page, 'Avion F-PLA2').textContent).toContain('PL101');
    expect(undoable).toHaveBeenCalledWith('Vol PL101 déplacé sur F-PLA2.');
  });

  it('undoes the last move with the opposite move', async () => {
    const page = await create();
    undoable.mockReturnValue(of(undefined));
    await drag(page, 'PL101', 'Avion F-PLA2');
    const [flight1] = sample().flights;
    http.expectOne((r) => r.url === '/api/fares').flush([]);
    http
      .expectOne('/api/flights/1/aircraft')
      .flush({ ...flight1, aircraft: { id: 2, registration: 'F-PLA2', model: 'A320neo' } });

    http.expectOne((r) => r.url === '/api/fares').flush([]);
    const undo = http.expectOne('/api/flights/1/aircraft');
    expect(undo.request.body).toEqual({ aircraftId: 1 });
    undo.flush(flight1);
    await page.fixture.whenStable();
    expect(row(page, 'Avion F-PLA1').textContent).toContain('PL101');
    // Une annulation ne s'annule pas à son tour.
    expect(undoable).toHaveBeenCalledTimes(1);
    expect(success).toHaveBeenCalledWith('Vol PL101 déplacé sur F-PLA1.');
  });

  it('refuses a move that breaks a rule, leaves the flight in place and explains why', async () => {
    const page = await create();
    expect(await drag(page, 'PL101', 'Avion F-PLA3')).toContain('En maintenance');
    await page.fixture.whenStable();

    http.expectNone('/api/flights/1/aircraft');
    expect(row(page, 'Avion F-PLA1').textContent).toContain('PL101');
    const data = openDialog.mock.calls[0][1].data as ConfirmDialogData;
    expect(data.message).toBe('Le vol PL101 reste sur F-PLA1 :');
    expect(data.details?.[0]).toContain('F-PLA3 est en maintenance sur ce créneau');
  });

  it('refuses an aircraft with fewer seats than already sold', async () => {
    const page = await create();
    await drag(page, 'PL101', 'Avion F-PLA2');
    http.expectOne((r) => r.url === '/api/fares').flush([{ seatsSold: 150 }, { seatsSold: 50 }]);
    await page.fixture.whenStable();

    http.expectNone('/api/flights/1/aircraft');
    expect(row(page, 'Avion F-PLA1').textContent).toContain('PL101');
    expect((openDialog.mock.calls[0][1].data as ConfirmDialogData).details).toEqual([
      'F-PLA2 a 186 places, mais 200 sont déjà vendues.',
    ]);
  });

  it('puts the flight back and reloads when the API refuses the move', async () => {
    const page = await create();
    await drag(page, 'PL101', 'Avion F-PLA2');
    http.expectOne((r) => r.url === '/api/fares').flush([]);
    await page.fixture.whenStable().catch(() => undefined);
    // En attendant la réponse, le vol est déjà affiché sur l'avion choisi.
    expect(row(page, 'Avion F-PLA2').textContent).toContain('PL101');

    http
      .expectOne('/api/flights/1/aircraft')
      .flush({ detail: 'Aircraft F-PLA2 is already assigned' }, { status: 409, statusText: 'Conflict' });
    await answer(page, sample());
    expect(row(page, 'Avion F-PLA1').textContent).toContain('PL101');
    expect((openDialog.mock.calls[0][1].data as ConfirmDialogData).details).toEqual([
      'Aircraft F-PLA2 is already assigned',
    ]);
  });

  it('offers to retry when the planning cannot be loaded', async () => {
    const page = await create();
    button(page, 'Jour suivant').click();
    TestBed.tick();
    http.match((r) => r.method === 'GET').forEach((r) => r.cancelled || r.flush(null, { status: 500, statusText: 'Error' }));
    await page.fixture.whenStable();
    expect(page.html.textContent).toContain("Le planning n'a pas pu être chargé");

    button(page, 'Réessayer').click();
    await answer(page, sample());
    expect(page.html.querySelector('app-planning-gantt')).not.toBeNull();
  });
});
