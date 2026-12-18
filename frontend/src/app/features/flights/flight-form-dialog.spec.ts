import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Aircraft, Airport, Flight, FlightRequest, Pilot } from '../../core/api/api.models';
import { FlightFormData, FlightFormDialog } from './flight-form-dialog';

const CDG: Airport = {
  id: 1,
  iataCode: 'CDG',
  name: 'Paris-Charles de Gaulle',
  city: 'Paris',
  country: 'France',
  timezone: 'Europe/Paris',
  latitude: null,
  longitude: null,
};
const JFK: Airport = { ...CDG, id: 2, iataCode: 'JFK', name: 'John F. Kennedy', city: 'New York', country: 'États-Unis', timezone: 'America/New_York' };

const A320: Aircraft = {
  id: 1,
  registration: 'F-PLA1',
  aircraftType: { id: 1, name: 'A320neo', manufacturer: 'Airbus', seatCount: 180 },
  manufacturer: 'Airbus',
  model: 'A320neo',
  seatCapacity: 180,
  inServiceDate: '2020-01-01',
  flightHours: 1000,
  active: true,
  status: 'AVAILABLE',
};

function pilot(overrides: Partial<Pilot>): Pilot {
  return {
    id: 1,
    userId: 1,
    licenseNumber: 'FR-001',
    firstName: 'Claire',
    lastName: 'Martin',
    rank: 'CAPTAIN',
    email: 'claire.martin@planit.test',
    birthDate: '1985-01-01',
    medicalExpiryDate: '2030-12-31',
    medicalValid: true,
    flightHours: 8000,
    active: true,
    qualifications: [A320.aircraftType],
    ...overrides,
  };
}

const CLAIRE = pilot({});
const HUGO = pilot({ id: 2, userId: 2, firstName: 'Hugo', lastName: 'Bernard', rank: 'FIRST_OFFICER' });

/** Vol existant : CDG 08:00 (07:00 UTC) → JFK 10:30 (15:30 UTC), retardé de 20 min. */
const FLIGHT: Flight = {
  id: 7,
  flightNumber: 'PL001',
  departureAirport: { id: 1, iataCode: 'CDG', city: 'Paris', timezone: 'Europe/Paris' },
  arrivalAirport: { id: 2, iataCode: 'JFK', city: 'New York', timezone: 'America/New_York' },
  scheduledDeparture: '2026-12-20T07:00:00Z',
  scheduledArrival: '2026-12-20T15:30:00Z',
  delayMinutes: 20,
  estimatedDeparture: '2026-12-20T07:20:00Z',
  estimatedArrival: '2026-12-20T15:50:00Z',
  aircraft: null,
  captain: null,
  firstOfficer: null,
  status: 'DELAYED',
};

const isFlights = (req: HttpRequest<unknown>) => req.method === 'GET' && req.url === '/api/flights';

describe('FlightFormDialog', () => {
  let http: HttpTestingController;
  let close: ReturnType<typeof vi.fn>;

  function create(flight?: Flight) {
    close = vi.fn();
    const data: FlightFormData = { flight, aircraft: [A320], pilots: [CLAIRE, HUGO], airports: [CDG, JFK] };
    TestBed.configureTestingModule({
      imports: [FlightFormDialog],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: { close } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(FlightFormDialog);
    fixture.detectChanges();
    http.expectOne('/api/maintenances').flush([]);
    http.expectOne('/api/crew-requests?status=APPROVED').flush([]);
    const page = fixture.componentInstance as unknown as {
      form: FormGroup;
      save(): void;
      conflicts(): { code: string; message: string }[];
      duration(): string | null;
    };
    return { fixture, page };
  }

  /** Répond aux vols proches du créneau, chargés pour vérifier les disponibilités. */
  async function flushContext(flights: Flight[]) {
    TestBed.tick();
    http.expectOne(isFlights).flush(flights);
    // La ressource reçoit la réponse de façon asynchrone.
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  afterEach(() => http.verify());

  it('creates a flight without aircraft nor crew, with times converted from the airport timezones to UTC', async () => {
    const { page } = create();
    page.form.patchValue({
      flightNumber: 'pl001',
      departureAirportId: 1,
      arrivalAirportId: 2,
      departureLocal: '2026-12-20T08:00',
      arrivalLocal: '2026-12-20T10:30',
    });
    await flushContext([]);
    expect(page.duration()).toBe('8 h 30');

    page.save();
    const req = http.expectOne((r) => r.method === 'POST' && r.url === '/api/flights');
    expect(req.request.body).toEqual({
      flightNumber: 'PL001',
      departureAirportId: 1,
      arrivalAirportId: 2,
      scheduledDeparture: '2026-12-20T07:00:00.000Z',
      scheduledArrival: '2026-12-20T15:30:00.000Z',
      aircraftId: null,
      captainId: null,
      firstOfficerId: null,
      status: 'SCHEDULED',
      delayMinutes: 0,
    } satisfies FlightRequest);
    req.flush(FLIGHT);
    expect(close).toHaveBeenCalledWith(FLIGHT);
  });

  it('pre-fills an existing flight at the local time of its airports and keeps its status and delay', async () => {
    const { page } = create(FLIGHT);
    await flushContext([]);
    expect(page.form.getRawValue()).toMatchObject({
      flightNumber: 'PL001',
      departureLocal: '2026-12-20T08:00',
      arrivalLocal: '2026-12-20T10:30',
    });

    page.form.patchValue({ aircraftId: 1, captainId: 1, firstOfficerId: 2 });
    page.save();
    const req = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/flights/7');
    expect(req.request.body).toMatchObject({
      aircraftId: 1,
      captainId: 1,
      firstOfficerId: 2,
      status: 'DELAYED',
      delayMinutes: 20,
    });
    req.flush(FLIGHT);
  });

  it('explains each conflict and does not send a refused assignment', async () => {
    const { fixture, page } = create(FLIGHT);
    const busy: Flight = {
      ...FLIGHT,
      id: 8,
      flightNumber: 'PL002',
      aircraft: { id: 1, registration: 'F-PLA1', model: 'A320neo' },
      captain: { id: 1, fullName: 'Claire Martin' },
      status: 'SCHEDULED',
    };
    await flushContext([busy]);
    page.form.patchValue({ aircraftId: 1, captainId: 2, firstOfficerId: 1 });
    fixture.detectChanges();

    expect(page.conflicts().map((c) => c.code)).toEqual(['CAPTAIN_RANK', 'AIRCRAFT_BUSY', 'PILOT_BUSY']);
    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain("Hugo Bernard n'a pas le grade de commandant de bord.");
    expect(text).toContain('F-PLA1 est déjà affecté au vol PL002 (CDG → JFK) sur ce créneau.');
    expect(text).toContain('Claire Martin est déjà affecté au vol PL002 (CDG → JFK) sur ce créneau.');

    page.save();
    http.expectNone((r) => r.method === 'PUT');
    expect(close).not.toHaveBeenCalled();
  });

  it('refuses the same airport and an arrival before the departure', () => {
    const { page } = create();
    page.form.patchValue({
      flightNumber: 'PL001',
      departureAirportId: 1,
      arrivalAirportId: 1,
      departureLocal: '2026-12-20T08:00',
      arrivalLocal: '2026-12-20T07:00',
    });
    TestBed.tick();
    expect(page.conflicts().map((c) => c.code)).toEqual(['SAME_AIRPORT', 'ARRIVAL_NOT_AFTER_DEPARTURE']);
    page.save();
    http.expectNone((r) => r.method === 'POST');
  });

  it('does not send an incomplete form', () => {
    const { page } = create();
    page.save();
    http.expectNone((r) => r.method === 'POST');
    expect(close).not.toHaveBeenCalled();
  });

  it('shows the reason given by the server when it refuses the flight', async () => {
    const { fixture, page } = create(FLIGHT);
    await flushContext([]);
    page.save();
    http
      .expectOne((r) => r.method === 'PUT')
      .flush({ status: 409, detail: 'Flight PL001 already exists at this departure time' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Enregistrement refusé par le serveur : Flight PL001 already exists at this departure time',
    );
    expect(close).not.toHaveBeenCalled();
  });
});
