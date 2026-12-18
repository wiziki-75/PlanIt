import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { AirportFormDialog, timezoneValidator } from './airport-form-dialog';

interface Page {
  form: FormGroup;
  save(): void;
}

describe('AirportFormDialog', () => {
  let http: HttpTestingController;
  let close: ReturnType<typeof vi.fn>;

  async function create() {
    close = vi.fn();
    TestBed.configureTestingModule({
      imports: [AirportFormDialog],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialogRef, useValue: { close } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AirportFormDialog);
    await fixture.whenStable();
    return { fixture, page: fixture.componentInstance as unknown as Page };
  }

  const VALID = {
    iataCode: 'bes',
    name: ' Aéroport Brest Bretagne ',
    city: 'Brest',
    country: 'France',
    timezone: 'Europe/Paris',
    latitude: 48.447911,
    longitude: -4.418539,
  };

  it('posts the airport with an uppercase IATA code and closes with it', async () => {
    const { page } = await create();
    page.form.setValue(VALID);
    page.save();

    const req = http.expectOne('/api/airports');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      ...VALID,
      iataCode: 'BES',
      name: 'Aéroport Brest Bretagne',
    });
    req.flush({ id: 42, ...req.request.body });
    expect(close).toHaveBeenCalledWith(expect.objectContaining({ id: 42, iataCode: 'BES' }));
  });

  it('accepts an airport without coordinates', async () => {
    const { page } = await create();
    page.form.setValue({ ...VALID, latitude: null, longitude: null });
    page.save();

    expect(http.expectOne('/api/airports').request.body).toEqual(
      expect.objectContaining({ latitude: null }),
    );
  });

  it('refuses a single coordinate, a bad code or an unknown time zone without calling the API', async () => {
    const { page } = await create();
    for (const invalid of [{ longitude: null }, { iataCode: 'BE' }, { timezone: 'Mars/Olympus' }]) {
      page.form.setValue({ ...VALID, ...invalid });
      page.save();
      expect(page.form.invalid).toBe(true);
    }
    http.expectNone('/api/airports');
    expect(close).not.toHaveBeenCalled();
  });

  it('flags the IATA code when it is already used', async () => {
    const { fixture, page } = await create();
    page.form.setValue(VALID);
    page.save();
    http
      .expectOne('/api/airports')
      .flush({ detail: 'duplicate' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();

    expect(page.form.get('iataCode')?.hasError('duplicate')).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Un aéroport utilise déjà ce code.',
    );
    expect(close).not.toHaveBeenCalled();
  });

  it('validates IANA time zones', () => {
    expect(timezoneValidator(new FormControl('America/Toronto', { nonNullable: true }))).toBeNull();
    expect(timezoneValidator(new FormControl('Europe/Nowhere', { nonNullable: true }))).toEqual({
      timezone: true,
    });
  });
});
