import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Aircraft } from '../../core/api/api.models';
import { AircraftList } from './aircraft-list';

const AIRCRAFT: Aircraft = {
  id: 1,
  registration: 'F-PLA1',
  aircraftType: { id: 1, name: 'A320neo', manufacturer: 'Airbus', seatCount: 180 },
  manufacturer: 'Airbus',
  model: 'A320neo',
  seatCapacity: 180,
  inServiceDate: '2020-01-01',
  flightHours: 1000,
  active: true,
  status: 'IN_MAINTENANCE',
};

describe('AircraftList', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AircraftList],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  function flush(fleet: Aircraft[] | null, status = 200) {
    http.expectOne('/api/aircraft-types').flush([]);
    http
      .expectOne('/api/aircraft')
      .flush(fleet, status === 200 ? {} : { status, statusText: 'Server Error' });
  }

  it('displays the registration, the type and the availability', async () => {
    const fixture = TestBed.createComponent(AircraftList);
    flush([AIRCRAFT]);
    await fixture.whenStable();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('F-PLA1');
    expect(text).toContain('Airbus A320neo');
    expect(text).toContain('En maintenance');
  });

  it('shows an empty state when the fleet is empty', async () => {
    const fixture = TestBed.createComponent(AircraftList);
    flush([]);
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Aucun avion dans la flotte');
  });

  it('shows an error state when the API fails', async () => {
    const fixture = TestBed.createComponent(AircraftList);
    flush(null, 500);
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain("n'a pas pu être chargée");
  });
});
