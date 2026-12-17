import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { AppRole } from './auth.config';
import { appRoleGuard, authGuard, homeRedirect, pilotGuard, plannerGuard } from './auth.guards';
import { AuthService } from './auth.service';
import { fakeAuthService } from './auth.testing';

describe('appRoleGuard', () => {
  function run(roles: AppRole[]) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: fakeAuthService({ roles }) }],
    });
    const result = TestBed.runInInjectionContext(() =>
      appRoleGuard({} as ActivatedRouteSnapshot, { url: '/pilots' } as RouterStateSnapshot),
    );
    return result instanceof UrlTree ? TestBed.inject(Router).serializeUrl(result) : result;
  }

  it('sends accounts without a PlanIt role to the waiting page', () => {
    expect(run([])).toBe('/pending');
  });

  it('lets pilots, planners and admins in', () => {
    expect(run(['pilot'])).toBe(true);
    expect(run(['admin'])).toBe(true);
  });
});

describe('authGuard', () => {
  it('sends a visitor to the login page with the requested page', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: fakeAuthService({ authenticated: false }) }],
    });
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url: '/pilots' } as RouterStateSnapshot),
    ) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(result)).toBe('/login?redirect=%2Fpilots');
  });
});

describe('plannerGuard', () => {
  function run(roles: AppRole[]) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: fakeAuthService({ roles }) }],
    });
    const result = TestBed.runInInjectionContext(() =>
      plannerGuard({} as ActivatedRouteSnapshot, { url: '/planning' } as RouterStateSnapshot),
    );
    return result instanceof UrlTree ? TestBed.inject(Router).serializeUrl(result) : result;
  }

  it('lets admins and planners in, and sends pilots to the flights', () => {
    expect(run(['admin'])).toBe(true);
    expect(run(['planner'])).toBe(true);
    expect(run(['pilot', 'planner'])).toBe(true);
    expect(run(['pilot'])).toBe('/flights');
  });
});

describe('pilotGuard', () => {
  function run(roles: AppRole[]) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: fakeAuthService({ roles }) }],
    });
    const result = TestBed.runInInjectionContext(() =>
      pilotGuard({} as ActivatedRouteSnapshot, { url: '/my-space' } as RouterStateSnapshot),
    );
    return result instanceof UrlTree ? TestBed.inject(Router).serializeUrl(result) : result;
  }

  it('lets pilots in, and sends the other accounts to the flights', () => {
    expect(run(['pilot'])).toBe(true);
    expect(run(['pilot', 'planner'])).toBe(true);
    expect(run(['planner'])).toBe('/flights');
    expect(run(['admin'])).toBe('/flights');
  });
});

describe('homeRedirect', () => {
  function run(options: { roles?: AppRole[]; authenticated?: boolean }) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: fakeAuthService(options) }],
    });
    return TestBed.runInInjectionContext(() => homeRedirect());
  }

  it('opens the pilot space for a pilot and the flights for the other accounts', () => {
    expect(run({ authenticated: false })).toBe('/login');
    expect(run({ roles: ['pilot'] })).toBe('/my-space');
    expect(run({ roles: ['pilot', 'planner'] })).toBe('/flights');
    expect(run({ roles: ['admin'] })).toBe('/flights');
    // Un compte sans rôle est ensuite renvoyé vers la page d'attente par appRoleGuard.
    expect(run({ roles: [] })).toBe('/flights');
  });
});
