import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Flight } from '../../core/api/api.models';
import { flight } from '../planning/planning.testing';
import { FlightIssueDialog } from './flight-issue-dialog';

const FLIGHT: Flight = flight(7, '2027-01-10T07:00:00Z', '2027-01-10T08:30:00Z', { flightNumber: 'PL101' });

describe('FlightIssueDialog', () => {
  function setup() {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [FlightIssueDialog],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialogRef, useValue: { close } },
        { provide: MAT_DIALOG_DATA, useValue: { pilotId: 4, flight: FLIGHT } },
      ],
    });
    const fixture = TestBed.createComponent(FlightIssueDialog);
    fixture.detectChanges();
    const page = fixture.componentInstance as unknown as { message: { setValue(v: string): void; invalid: boolean }; send(): void };
    return { fixture, page, close, http: TestBed.inject(HttpTestingController) };
  }

  it('names the flight', () => {
    const { fixture } = setup();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Vol PL101 · CDG → NCE');
  });

  it('requires a description', () => {
    const { page, http } = setup();
    page.send();
    page.message.setValue('   ');
    page.send();
    http.expectNone('/api/crew-requests');
    expect(page.message.invalid).toBe(true);
  });

  it('sends a FLIGHT_ISSUE request and closes with it', () => {
    const { page, http, close } = setup();
    page.message.setValue('  Climatisation en panne  ');
    page.send();

    const req = http.expectOne({ method: 'POST', url: '/api/crew-requests' });
    expect(req.request.body).toEqual({ pilotId: 4, type: 'FLIGHT_ISSUE', flightId: 7, message: 'Climatisation en panne' });
    req.flush({ id: 1 });
    expect(close).toHaveBeenCalledWith({ id: 1 });
  });

  it('shows the API refusal inside the dialog', async () => {
    const { fixture, page, http, close } = setup();
    page.message.setValue('Problème');
    page.send();
    http
      .expectOne('/api/crew-requests')
      .flush({ detail: 'The pilot is not on the crew of flight PL101' }, { status: 422, statusText: 'Unprocessable' });
    await fixture.whenStable();
    expect(close).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('.form-error')?.textContent).toContain('not on the crew');
  });
});
