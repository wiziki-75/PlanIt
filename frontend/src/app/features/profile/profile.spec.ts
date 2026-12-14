import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import localeFr from '@angular/common/locales/fr';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserProfile } from '../../core/api/api.models';
import { Profile } from './profile';

function isoInDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const PILOT: UserProfile = {
  id: 3,
  firstName: 'Claire',
  lastName: 'Martin',
  email: 'claire.martin@planit.local',
  role: 'PILOT',
  pilot: {
    birthDate: '1986-04-17',
    rank: 'CAPTAIN',
    medicalExpiryDate: isoInDays(200),
    flightHours: 8420,
    qualifications: ['A320', 'A330'],
  },
};

const ADMIN: UserProfile = {
  id: 1,
  firstName: 'Admin',
  lastName: 'Demo',
  email: 'admin.demo@planit.local',
  role: 'ADMIN',
  pilot: null,
};

describe('Profile', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    registerLocaleData(localeFr);
    TestBed.configureTestingModule({
      imports: [Profile],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: 'fr-FR' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  async function render(profile: UserProfile): Promise<ComponentFixture<Profile>> {
    const fixture = TestBed.createComponent(Profile);
    http.expectOne({ method: 'GET', url: '/api/me/profile' }).flush(profile);
    await fixture.whenStable();
    return fixture;
  }

  const el = (f: ComponentFixture<Profile>) => f.nativeElement as HTMLElement;
  const input = (f: ComponentFixture<Profile>, name: string) =>
    el(f).querySelector(`input[formcontrolname="${name}"]`) as HTMLInputElement;

  it('shows the pilot block for a pilot, read-only', async () => {
    const fixture = await render(PILOT);
    const block = el(fixture).querySelector('[data-testid="pilot-block"]');
    expect(block).not.toBeNull();
    const text = block!.textContent ?? '';
    expect(text).toContain('Commandant de bord');
    expect(text).toContain('A320');
    expect(text).toContain('Valide');
    expect(block!.querySelector('input')).toBeNull();
  });

  it('hides the pilot block for an admin', async () => {
    const fixture = await render(ADMIN);
    expect(el(fixture).textContent).toContain('Administrateur');
    expect(el(fixture).querySelector('[data-testid="pilot-block"]')).toBeNull();
  });

  it('shows the e-mail as read-only', async () => {
    const fixture = await render(PILOT);
    const email = el(fixture).querySelector('[data-testid="email"]') as HTMLInputElement;
    expect(email.value).toBe('claire.martin@planit.local');
    expect(email.readOnly).toBe(true);
  });

  it('warns when the medical check expires within 30 days', async () => {
    const fixture = await render({
      ...PILOT,
      pilot: { ...PILOT.pilot!, medicalExpiryDate: isoInDays(10) },
    });
    expect(el(fixture).querySelector('[role="alert"]')?.textContent).toContain(
      'expire dans 10 jours',
    );
  });

  it('warns when the medical check is expired', async () => {
    const fixture = await render({
      ...PILOT,
      pilot: { ...PILOT.pilot!, medicalExpiryDate: isoInDays(-1) },
    });
    expect(el(fixture).querySelector('[role="alert"]')?.textContent).toContain('a expiré');
  });

  it('shows a clear message when a name is empty or invalid, and does not call the API', async () => {
    const fixture = await render(PILOT);
    const lastName = input(fixture, 'lastName');
    lastName.value = '';
    lastName.dispatchEvent(new Event('input'));
    lastName.dispatchEvent(new Event('blur'));
    const firstName = input(fixture, 'firstName');
    firstName.value = 'Cl@ire';
    firstName.dispatchEvent(new Event('input'));
    firstName.dispatchEvent(new Event('blur'));
    (el(fixture).querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    const text = el(fixture).textContent ?? '';
    expect(text).toContain('Ce champ est obligatoire.');
    expect(text).toContain('Uniquement des lettres');
    http.expectNone({ method: 'PUT' });
  });

  it('saves the first and last name', async () => {
    const fixture = await render(PILOT);
    const lastName = input(fixture, 'lastName');
    lastName.value = '  Martin-Dupont ';
    lastName.dispatchEvent(new Event('input'));
    (el(fixture).querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));

    const req = http.expectOne({ method: 'PUT', url: '/api/me/profile' });
    expect(req.request.body).toEqual({ firstName: 'Claire', lastName: 'Martin-Dupont' });
    req.flush({ ...PILOT, lastName: 'Martin-Dupont' });
    await fixture.whenStable();
    expect(input(fixture, 'lastName').value).toBe('Martin-Dupont');
  });
});
