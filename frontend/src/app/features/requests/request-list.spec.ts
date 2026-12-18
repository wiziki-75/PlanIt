import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { CrewRequest } from '../../core/api/api.models';
import { AuthService } from '../../core/auth/auth.service';
import { fakeAuthService } from '../../core/auth/auth.testing';
import { RequestList } from './request-list';

const LEAVE: CrewRequest = {
  id: 7,
  pilot: { id: 4, fullName: 'Lucas Petit' },
  flight: null,
  type: 'LEAVE',
  startDate: '2027-01-10',
  endDate: '2027-01-17',
  message: "Congés d'hiver",
  status: 'PENDING',
  createdAt: '2026-12-01T10:00:00Z',
};

describe('RequestList', () => {
  let http: HttpTestingController;

  function setup(roles: ('admin' | 'planner' | 'pilot')[] = ['admin']) {
    TestBed.configureTestingModule({
      imports: [RequestList],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: fakeAuthService({ roles }) },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(RequestList);
    http.expectOne('/api/crew-requests').flush([LEAVE]);
    return fixture;
  }

  const button = (f: { nativeElement: unknown }, label: string) =>
    [...(f.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent?.includes(label),
    )!;

  const text = (f: { nativeElement: unknown }) => (f.nativeElement as HTMLElement).textContent ?? '';

  it('lists the pending requests with accept and refuse buttons', async () => {
    const fixture = setup();
    await fixture.whenStable();

    expect(text(fixture)).toContain('Lucas Petit');
    expect(text(fixture)).toContain('Congé');
    expect(text(fixture)).toContain('Accepter');
    expect(text(fixture)).toContain('Refuser');
  });

  it('offers a pilot to create a request for themselves', async () => {
    const fixture = setup(['pilot']);
    const open = vi.spyOn(TestBed.inject(MatDialog), 'open');
    http.expectOne('/api/me').flush({ roles: ['pilot'], pilotId: 4 });
    http.expectOne('/api/flights').flush([]);
    http.expectOne('/api/flights/open').flush([]);
    await fixture.whenStable();

    button(fixture, 'Nouvelle demande').click();

    expect(open).toHaveBeenCalledOnce();
    const data = open.mock.calls[0][1]!.data as { pilotId: number };
    expect(data.pilotId).toBe(4);
  });

  it('does not offer to create a request to a planner', async () => {
    const fixture = setup(['planner']);
    await fixture.whenStable();

    expect(text(fixture)).not.toContain('Nouvelle demande');
  });

  it('does not offer to decide to a planner', async () => {
    const fixture = setup(['planner']);
    await fixture.whenStable();

    expect(text(fixture)).not.toContain('Accepter');
  });

  it('does not offer to decide to a pilot', async () => {
    const fixture = setup(['pilot']);
    await fixture.whenStable();

    expect(text(fixture)).not.toContain('Accepter');
  });

  it('marks a request as approved after accepting it', async () => {
    const fixture = setup();
    await fixture.whenStable();
    button(fixture, 'Accepter').click();

    http.expectOne({ method: 'POST', url: '/api/crew-requests/7/approve' }).flush({ ...LEAVE, status: 'APPROVED' });
    await fixture.whenStable();

    // Le filtre par défaut (« en attente ») ne montre plus la demande traitée.
    expect(text(fixture)).toContain('Aucune demande ne correspond');
  });

  it('warns with the assigned flights when the leave overlaps a flight', async () => {
    const fixture = setup();
    const open = vi.spyOn(TestBed.inject(MatDialog), 'open');
    await fixture.whenStable();
    button(fixture, 'Accepter').click();

    http
      .expectOne('/api/crew-requests/7/approve')
      .flush({ detail: 'The pilot is assigned to flights during this period: PL101' }, { status: 409, statusText: 'Conflict' });
    http.expectOne((r) => r.url === '/api/flights' && r.params.get('pilotId') === '4').flush([
      {
        id: 1,
        flightNumber: 'PL101',
        departureAirport: { iataCode: 'CDG' },
        arrivalAirport: { iataCode: 'NCE' },
        status: 'SCHEDULED',
      },
    ]);

    expect(open).toHaveBeenCalledOnce();
    const data = open.mock.calls[0][1]!.data as { warning: boolean; details: string[] };
    expect(data.warning).toBe(true);
    expect(data.details).toEqual(['PL101 · CDG → NCE']);
  });

  it('shows an error state when the API fails', async () => {
    TestBed.configureTestingModule({
      imports: [RequestList],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: AuthService, useValue: fakeAuthService() }],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(RequestList);
    http.expectOne('/api/crew-requests').flush(null, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();

    expect(text(fixture)).toContain("n'ont pas pu être chargées");
  });
});
