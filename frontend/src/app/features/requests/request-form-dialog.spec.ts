import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Flight, Pilot } from '../../core/api/api.models';
import { RequestFormDialog } from './request-form-dialog';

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
            pilots: [{ id: 4, firstName: 'Lucas', lastName: 'Petit' } as Pilot],
            flights: [
              { id: 9, flightNumber: 'PL101', departureAirport: { iataCode: 'CDG' }, arrivalAirport: { iataCode: 'NCE' } } as Flight,
            ],
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(RequestFormDialog);
    return { fixture, close, http: TestBed.inject(HttpTestingController), form: (fixture.componentInstance as any).form };
  }

  it('refuses a leave without dates or pilot', () => {
    const { fixture, http, form } = setup();
    (fixture.componentInstance as any).save();
    http.expectNone('/api/crew-requests');
    expect(form.invalid).toBe(true);
  });

  it('sends a leave with its dates', () => {
    const { fixture, close, http, form } = setup();
    form.patchValue({ pilotId: 4, type: 'LEAVE', startDate: '2027-01-10', endDate: '2027-01-17', message: ' Congés ' });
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
    form.patchValue({ pilotId: 4, type: 'FLIGHT_ASSIGNMENT' });
    (fixture.componentInstance as any).save();
    http.expectNone('/api/crew-requests');

    form.patchValue({ flightId: 9 });
    (fixture.componentInstance as any).save();
    const req = http.expectOne('/api/crew-requests');
    expect(req.request.body).toMatchObject({ type: 'FLIGHT_ASSIGNMENT', flightId: 9, startDate: null, endDate: null });
  });

  it('shows the API error inside the form', () => {
    const { fixture, http, form } = setup();
    form.patchValue({ pilotId: 4, type: 'LEAVE', startDate: '2027-01-10', endDate: '2027-01-17' });
    (fixture.componentInstance as any).save();
    http.expectOne('/api/crew-requests').flush({ detail: 'Dates overlap' }, { status: 422, statusText: 'Unprocessable' });
    fixture.detectChanges();
    expect((fixture.componentInstance as any).error()).toBeTruthy();
  });
});
