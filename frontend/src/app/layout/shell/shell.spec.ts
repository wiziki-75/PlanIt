import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSidenav } from '@angular/material/sidenav';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { AppRole } from '../../core/auth/auth.config';
import { AuthService } from '../../core/auth/auth.service';
import { fakeAuthService } from '../../core/auth/auth.testing';
import { Shell } from './shell';

describe('Shell', () => {
  async function render(options: { roles?: AppRole[] }) {
    const auth = fakeAuthService(options);
    await TestBed.configureTestingModule({
      imports: [Shell],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(Shell);
    await fixture.whenStable();
    const sidenav = fixture.debugElement.query(By.directive(MatSidenav))?.componentInstance as
      | MatSidenav
      | undefined;
    return { html: fixture.nativeElement as HTMLElement, sidenav };
  }

  it('shows the navigation and the connected user', async () => {
    const { html, sidenav } = await render({ roles: ['planner'] });
    expect(html.querySelector('.brand')?.textContent).toContain('PlanIt');
    expect(html.querySelectorAll('mat-nav-list a').length).toBe(7);
    expect(sidenav?.opened).toBe(true);
    expect(html.querySelector('.user')?.textContent).toContain('Planner Demo');
    expect(html.querySelector('.user')?.textContent).toContain('Planificateur');
  });

  it('hides the planning from pilots and shows them their space', async () => {
    const { html } = await render({ roles: ['pilot'] });
    expect(html.querySelector('a[href="/planning"]')).toBeNull();
    expect(html.querySelector('a[href="/my-space"]')?.textContent).toContain('Mon espace');
    expect(html.querySelector('a[href="/my-planning"]')?.textContent).toContain('Mon planning');
    expect(html.querySelectorAll('mat-nav-list a').length).toBe(8);
  });

  it('hides the pilot space from planners', async () => {
    const { html } = await render({ roles: ['planner'] });
    expect(html.querySelector('a[href="/my-space"]')).toBeNull();
    expect(html.querySelector('a[href="/my-planning"]')).toBeNull();
  });

  it('hides the navigation from an account without a PlanIt role', async () => {
    const { sidenav } = await render({ roles: [] });
    expect(sidenav?.opened).toBe(false);
  });
});
