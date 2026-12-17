import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Flight, OpenFlight } from '../../core/api/api.models';
import { openSeatsLabel, RequestFormDialog } from './request-form-dialog';

describe('RequestFormDialog', () => {
  function setup() {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [RequestFormDialog],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialogRef, useValue: { close } },
        {
          provide: MAT_DIALOG_DATA,
          useValue: {
            pilotId: 4,
            flights: [
              { id: 9, flightNumber: 'PL101', departureAirport: { iataCode: 'CDG' }, arrivalAirport: { iataCode: 'NCE' } } as Flight,
            ],
            openFlights: [
              {
                id: 12,
                flightNumber: 'PL501',
                departureAirport: { id: 1, iataCode: 'CDG', city: 'Paris', timezone: 'Europe/Paris' },
                arrivalAirport: { id: 2, iataCode: 'NCE', city: 'Nice', timezone: 'Europe/Paris' },
                scheduledDeparture: '2027-01-10T07:00:00Z',
                scheduledArrival: '2027-01-10T08:30:00Z',
                openSeats: ['FIRST_OFFICER'],
              } satisfies OpenFlight,
            ],
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(RequestFormDialog);
    return { fixture, close, http: TestBed.inject(HttpTestingController), form: (fixture.componentInstance as any).form };
  }

  it('refuses a leave without dates', () => {
    const { fixture, http, form } = setup();
    (fixture.componentInstance as any).save();
    http.expectNone('/api/crew-requests');
    expect(form.invalid).toBe(true);
  });

  it('sends a leave with its dates', () => {
    const { fixture, close, http, form } = setup();
    form.patchValue({ type: 'LEAVE', startDate: '2027-01-10', endDate: '2027-01-17', message: ' Congés ' });
    (fixture.componentInstance as any).save();

    const req = http.expectOne({ method: 'POST', url: '/api/crew-requests' });
    expect(req.request.body).toEqual({
      pilotId: 4, type: 'LEAVE', flightId: null, startDate: '2027-01-10', endDate: '2027-01-17', message: 'Congés',
    });
    req.flush({ id: 1 });
    expect(close).toHaveBeenCalledWith({ id: 1 });
  });

  it('asks for a flight, not dates, for a flight request', () => {
    const { fixture, http, form } = setup();
    form.patchValue({ type: 'FLIGHT_ASSIGNMENT' });
    (fixture.componentInstance as any).save();
    http.expectNone('/api/crew-requests');

    form.patchValue({ flightId: 12 });
    (fixture.componentInstance as any).save();
    const req = http.expectOne('/api/crew-requests');
    expect(req.request.body).toMatchObject({ type: 'FLIGHT_ASSIGNMENT', flightId: 12, startDate: null, endDate: null });
  });

  it('shows the API error inside the form', () => {
    const { fixture, http, form } = setup();
    form.patchValue({ type: 'LEAVE', startDate: '2027-01-10', endDate: '2027-01-17' });
    (fixture.componentInstance as any).save();
    http.expectOne('/api/crew-requests').flush({ detail: 'Dates overlap' }, { status: 422, statusText: 'Unprocessable' });
    fixture.detectChanges();
    expect((fixture.componentInstance as any).error()).toBeTruthy();
  });

  it('offers the open flights for a flight request and the own flights for a withdrawal', () => {
    const { fixture, form } = setup();
    const page = fixture.componentInstance as any;

    form.patchValue({ type: 'FLIGHT_ASSIGNMENT' });
    expect(page.flightChoices().map((f: { flightNumber: string; seats: string }) => [f.flightNumber, f.seats])).toEqual([
      ['PL501', 'place de copilote libre'],
    ]);

    form.patchValue({ flightId: 12 });
    form.patchValue({ type: 'FLIGHT_WITHDRAWAL' });
    expect(form.value.flightId).toBeNull();
    expect(page.flightChoices().map((f: { flightNumber: string }) => f.flightNumber)).toEqual(['PL101']);
  });

  it('reports an issue on an own flight with a required description', () => {
    const { fixture, http, form } = setup();
    const page = fixture.componentInstance as any;
    form.patchValue({ type: 'FLIGHT_ISSUE' });
    expect(page.flightChoices().map((f: { flightNumber: string }) => f.flightNumber)).toEqual(['PL101']);

    form.patchValue({ flightId: 9, message: '   ' });
    page.save();
    http.expectNone('/api/crew-requests');

    form.patchValue({ message: ' Climatisation en panne ' });
    page.save();
    const req = http.expectOne('/api/crew-requests');
    expect(req.request.body).toMatchObject({ type: 'FLIGHT_ISSUE', flightId: 9, startDate: null, message: 'Climatisation en panne' });
  });

  it('keeps the message optional for the other requests', () => {
    const { form } = setup();
    form.patchValue({ type: 'FLIGHT_ISSUE' });
    expect(form.controls.message.invalid).toBe(true);
    form.patchValue({ type: 'LEAVE' });
    expect(form.controls.message.valid).toBe(true);
  });

  it('describes the free crew seats', () => {
    expect(openSeatsLabel({ openSeats: ['CAPTAIN'] })).toBe('place de commandant libre');
    expect(openSeatsLabel({ openSeats: ['CAPTAIN', 'FIRST_OFFICER'] })).toBe('places de commandant et de copilote libres');
    expect(openSeatsLabel({ openSeats: [] })).toBe('');
  });
});
