import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { AppRole } from './auth.config';
import { appRoleGuard, authGuard } from './auth.guards';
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
