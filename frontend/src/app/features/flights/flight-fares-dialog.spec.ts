import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import localeFr from '@angular/common/locales/fr';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Fare, Flight } from '../../core/api/api.models';
import { NotificationService } from '../../core/notification/notification.service';
import { FlightFaresData, FlightFaresDialog } from './flight-fares-dialog';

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
  captain: null,
  firstOfficer: null,
  status: 'SCHEDULED',
};

const ECONOMY: Fare = { id: 1, flightId: 7, flightNumber: 'PL101', cabinClass: 'ECONOMY', price: 100, seatsSold: 150 };
const BUSINESS: Fare = { id: 2, flightId: 7, flightNumber: 'PL101', cabinClass: 'BUSINESS', price: 350, seatsSold: 20 };

interface Page {
  form: FormGroup;
  save(): void;
  edit(fare: Fare): void;
  remove(fare: Fare): void;
  classes(): string[];
  conflicts(): { code: string }[];
}

describe('FlightFaresDialog', () => {
  let http: HttpTestingController;
  let success: ReturnType<typeof vi.fn>;

  async function create(data: Partial<FlightFaresData> = {}, fares: Fare[] = [ECONOMY, BUSINESS]) {
    success = vi.fn();
    registerLocaleData(localeFr);
    TestBed.configureTestingModule({
      imports: [FlightFaresDialog],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: 'fr-FR' },
        { provide: MAT_DIALOG_DATA, useValue: { flight: FLIGHT, capacity: 186, editable: true, ...data } },
        { provide: NotificationService, useValue: { success, error: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(FlightFaresDialog);
    http.expectOne('/api/fares?flightId=7').flush(fares);
    await fixture.whenStable();
    return { fixture, page: fixture.componentInstance as unknown as Page, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
  }

  afterEach(() => http.verify());

  it('shows the fares in the cabin order with the seats sold and the revenue', async () => {
    const { fixture, text } = await create();
    const rows = [...(fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr')].map((r) => r.textContent);
    expect(rows[0]).toContain('Affaires');
    expect(rows[1]).toContain('Économique');
    expect(text()).toContain('170 / 186');
    // 150 × 100 + 20 × 350 = 22 000 €
    expect(text()).toMatch(/22\s000,00\s€/);
    expect(text()).toContain('Remplissage 91 % · 16 place(s) encore à vendre sur 186');
  });

  it('adds a fare for a class still free', async () => {
    const { page } = await create();
    expect(page.classes()).toEqual(['FIRST', 'PREMIUM_ECONOMY']);
    page.form.setValue({ cabinClass: 'FIRST', price: 900, seatsSold: 10 });
    page.save();

    const req = http.expectOne((r) => r.method === 'POST' && r.url === '/api/fares');
    expect(req.request.body).toEqual({ flightId: 7, cabinClass: 'FIRST', price: 900, seatsSold: 10 });
    req.flush({ ...ECONOMY, id: 3, cabinClass: 'FIRST', price: 900, seatsSold: 10 });
    expect(success).toHaveBeenCalledWith('Tarif Première enregistré.');
    expect(page.classes()).toEqual(['PREMIUM_ECONOMY']);
  });

  it('does not sell more seats than the aircraft has', async () => {
    const { fixture, page, text } = await create();
    page.form.setValue({ cabinClass: 'FIRST', price: 900, seatsSold: 17 });
    fixture.detectChanges();

    expect(page.conflicts().map((c) => c.code)).toEqual(['OVER_CAPACITY']);
    expect(text()).toContain("187 places vendues pour 186 sièges dans l'avion : il en reste 16 à vendre.");
    page.save();
    http.expectNone((r) => r.method === 'POST');
  });

  it('updates an existing fare', async () => {
    const { page } = await create();
    page.edit(ECONOMY);
    page.form.patchValue({ seatsSold: 166 });
    page.save();

    const req = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/fares/1');
    expect(req.request.body).toEqual({ flightId: 7, cabinClass: 'ECONOMY', price: 100, seatsSold: 166 });
    req.flush({ ...ECONOMY, seatsSold: 166 });
  });

  it('deletes a fare', async () => {
    const { page } = await create();
    page.remove(BUSINESS);
    const req = http.expectOne('/api/fares/2');
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
    expect(success).toHaveBeenCalledWith('Tarif Affaires supprimé.');
    expect(page.classes()).toContain('BUSINESS');
  });

  it('does not limit the seats without an aircraft', async () => {
    const { text } = await create({ capacity: null });
    expect(text()).toContain("Aucun avion affecté : le nombre de places vendues n'est pas limité.");
  });

  it('is read-only for a cancelled flight', async () => {
    const { fixture, text } = await create({ editable: false });
    expect(text()).not.toContain('Ajouter un tarif');
    expect((fixture.nativeElement as HTMLElement).querySelector('[aria-label="Modifier Affaires"]')).toBeNull();
  });
});
