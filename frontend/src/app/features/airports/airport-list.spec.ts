import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Airport } from '../../core/api/api.models';
import { AppRole } from '../../core/auth/auth.config';
import { AuthService } from '../../core/auth/auth.service';
import { fakeAuthService } from '../../core/auth/auth.testing';
import { AirportList, filterAirports } from './airport-list';

const CDG: Airport = {
  id: 1,
  iataCode: 'CDG',
  name: 'Aéroport Paris-Charles de Gaulle',
  city: 'Paris',
  country: 'France',
  timezone: 'Europe/Paris',
  latitude: 49.009722,
  longitude: 2.547778,
};
const GVA: Airport = {
  ...CDG,
  id: 2,
  iataCode: 'GVA',
  name: 'Aéroport de Genève',
  city: 'Genève',
  country: 'Suisse',
};

describe('AirportList', () => {
  let http: HttpTestingController;

  async function create(roles: AppRole[]) {
    TestBed.configureTestingModule({
      imports: [AirportList],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: fakeAuthService({ roles }) },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AirportList);
    http.expectOne('/api/airports').flush([GVA, CDG]);
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('lists the airports with their time zone', async () => {
    const text = await create(['planner']);
    expect(text).toContain('CDG');
    expect(text).toContain('Genève');
    expect(text).toContain('Europe/Paris');
    expect(text).toContain('2 aéroport(s) affiché(s) sur 2');
  });

  it('offers to add an airport to planners and admins only', async () => {
    expect(await create(['planner'])).toContain('Ajouter un aéroport');
    TestBed.resetTestingModule();
    expect(await create(['admin'])).toContain('Ajouter un aéroport');
    TestBed.resetTestingModule();
    expect(await create(['pilot'])).not.toContain('Ajouter un aéroport');
  });

  it('filters on code, name, city or country, ignoring case and accents', () => {
    expect(filterAirports([CDG, GVA], 'geneve')).toEqual([GVA]);
    expect(filterAirports([CDG, GVA], 'cdg')).toEqual([CDG]);
    expect(filterAirports([CDG, GVA], 'suisse')).toEqual([GVA]);
    expect(filterAirports([CDG, GVA], '  ')).toEqual([CDG, GVA]);
  });
});
