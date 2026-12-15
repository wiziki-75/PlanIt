import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { Flight } from '../../core/api/api.models';
import { NotificationService } from '../../core/notification/notification.service';
import { ConfirmDialogData } from '../../shared/components/confirm-dialog/confirm-dialog';
import { FlightActions } from './flight-actions';

const FLIGHT: Flight = {
  id: 7,
  flightNumber: 'PL101',
  departureAirport: { id: 1, iataCode: 'CDG', city: 'Paris', timezone: 'Europe/Paris' },
  arrivalAirport: { id: 2, iataCode: 'NCE', city: 'Nice', timezone: 'Europe/Paris' },
  scheduledDeparture: '2026-12-20T07:00:00Z',
  scheduledArrival: '2026-12-20T08:30:00Z',
  delayMinutes: 0,
  estimatedDeparture: '2026-12-20T07:00:00Z',
  estimatedArrival: '2026-12-20T08:30:00Z',
  aircraft: { id: 1, registration: 'F-PLA1', model: 'A320neo' },
  captain: { id: 1, fullName: 'Claire Martin' },
  firstOfficer: null,
  status: 'SCHEDULED',
};

describe('FlightActions', () => {
  let http: HttpTestingController;
  let open: ReturnType<typeof vi.fn>;
  let success: ReturnType<typeof vi.fn>;

  function setup(confirmed: boolean) {
    open = vi.fn(() => ({ afterClosed: () => of(confirmed) }));
    success = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialog, useValue: { open } },
        { provide: NotificationService, useValue: { success, error: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(FlightActions);
  }

  afterEach(() => http.verify());

  it('asks for confirmation, listing the aircraft and crew that will be freed', () => {
    setup(false).cancel(FLIGHT).subscribe();

    const data = open.mock.calls[0][1].data as ConfirmDialogData;
    expect(data.title).toBe('Annuler le vol PL101 ?');
    expect(data.message).toContain('Vol CDG → NCE du 20/12/2026 08:00 (UTC+1)');
    expect(data.message).toContain('restera visible');
    expect(data.details).toEqual(['Avion F-PLA1', 'Claire Martin (commandant de bord)']);
  });

  it('cancels the flight through its status once confirmed', () => {
    let result: Flight | undefined;
    setup(true).cancel(FLIGHT).subscribe((flight) => (result = flight));

    const req = http.expectOne('/api/flights/7/status');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ status: 'CANCELLED' });
    const cancelled: Flight = { ...FLIGHT, status: 'CANCELLED' };
    req.flush(cancelled);

    expect(result).toEqual(cancelled);
    expect(success).toHaveBeenCalledWith('Vol PL101 annulé.');
  });

  it('does nothing when the user changes their mind', () => {
    let emitted = false;
    setup(false).cancel(FLIGHT).subscribe(() => (emitted = true));

    http.expectNone('/api/flights/7/status');
    expect(emitted).toBe(false);
    expect(success).not.toHaveBeenCalled();
  });
});
