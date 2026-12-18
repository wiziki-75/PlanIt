import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { AppRole } from './core/auth/auth.config';
import { AuthService } from './core/auth/auth.service';
import { fakeAuthService } from './core/auth/auth.testing';

/** Navigation de l'application selon l'état de connexion. */
describe('App routes', () => {
  async function open(url: string, options: { authenticated: boolean; roles?: AppRole[] }) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: fakeAuthService(options) },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    return { url: TestBed.inject(Router).url, html: harness.routeNativeElement as HTMLElement };
  }

  it('opens the login page by default for a visitor', async () => {
    const { url, html } = await open('/', { authenticated: false });
    expect(url).toBe('/login');
    expect(html.querySelector('h1')?.textContent).toContain('Connexion');
    expect(html.querySelector('a[href="/register"]')).not.toBeNull();
  });

  it('opens the register page', async () => {
    const { url, html } = await open('/register', { authenticated: false });
    expect(url).toBe('/register');
    expect(html.querySelector('h1')?.textContent).toContain('Créer un compte');
  });

  it('sends a visitor to the login page, then back to the requested page', async () => {
    expect((await open('/pilots', { authenticated: false })).url).toBe('/login?redirect=%2Fpilots');
  });

  it('opens the flights for a connected user, and skips the login page', async () => {
    expect((await open('/', { authenticated: true })).url).toBe('/flights');
    TestBed.resetTestingModule();
    expect((await open('/login', { authenticated: true })).url).toBe('/flights');
  });

  it('keeps the planning for admins and planners', async () => {
    expect((await open('/planning', { authenticated: true, roles: ['pilot'] })).url).toBe('/flights');
    TestBed.resetTestingModule();
    expect((await open('/planning', { authenticated: true, roles: ['planner'] })).url).toBe('/planning');
  });

  it('keeps an account without a PlanIt role on the waiting page', async () => {
    expect((await open('/flights', { authenticated: true, roles: [] })).url).toBe('/pending');
  });
});
