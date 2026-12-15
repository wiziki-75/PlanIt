import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Pilot } from '../../core/api/api.models';
import { AuthService } from '../../core/auth/auth.service';
import { fakeAuthService } from '../../core/auth/auth.testing';
import { PilotList } from './pilot-list';

function daysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function pilot(id: number, lastName: string, medicalDays: number, active = true): Pilot {
  return {
    id,
    userId: id,
    licenseNumber: `FR-${id}`,
    firstName: 'Test',
    lastName,
    rank: 'CAPTAIN',
    email: `${lastName.toLowerCase()}@planit.demo`,
    birthDate: '1980-01-01',
    medicalExpiryDate: daysFromNow(medicalDays),
    medicalValid: medicalDays >= 0,
    flightHours: 1000,
    active,
    qualifications: [],
  };
}

describe('PilotList', () => {
  let http: HttpTestingController;

  function setup(pilots: Pilot[] | null, roles: ('admin' | 'planner' | 'pilot')[] = ['planner']) {
    TestBed.configureTestingModule({
      imports: [PilotList],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: fakeAuthService({ roles }) },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PilotList);
    http.expectOne('/api/aircraft-types').flush([]);
    http.expectOne('/api/pilots').flush(pilots, pilots ? {} : { status: 500, statusText: 'Server Error' });
    return fixture;
  }

  const text = (f: { nativeElement: unknown }) => (f.nativeElement as HTMLElement).textContent ?? '';

  it('flags an expired and an expiring medical certificate in the list', async () => {
    const fixture = setup([pilot(1, 'Expire', -3), pilot(2, 'Bientot', 10), pilot(3, 'Valide', 200)]);
    await fixture.whenStable();

    const content = text(fixture);
    expect(content).toContain('Expirée');
    expect(content).toContain('Expire bientôt');
    expect(content).toContain('Valide');
  });

  it('hides deactivated pilots until the status filter is changed', async () => {
    const fixture = setup([pilot(1, 'Actif', 200), pilot(2, 'Ancien', 200, false)]);
    await fixture.whenStable();

    expect(text(fixture)).toContain('Actif');
    expect(text(fixture)).not.toContain('Ancien');
  });

  it('only lets an admin or a planner add a pilot', async () => {
    const pilotView = setup([pilot(1, 'Actif', 200)], ['pilot']);
    await pilotView.whenStable();
    expect(text(pilotView)).not.toContain('Ajouter un pilote');
  });

  it('shows an empty state without pilots', async () => {
    const fixture = setup([]);
    await fixture.whenStable();
    expect(text(fixture)).toContain('Aucun pilote pour l');
  });

  it('shows an error state when the API fails', async () => {
    const fixture = setup(null);
    await fixture.whenStable();
    expect(text(fixture)).toContain("n'ont pas pu être chargés");
  });
});
