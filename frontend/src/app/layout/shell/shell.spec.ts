import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSidenav } from '@angular/material/sidenav';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { AppRole } from '../../core/auth/auth.config';
import { AuthService } from '../../core/auth/auth.service';
import { fakeAuthService } from '../../core/auth/auth.testing';
import { Shell } from './shell';

describe('Shell', () => {
  async function render(options: { roles?: AppRole[]; handset?: boolean }) {
    const auth = fakeAuthService(options);
    const screen = new BehaviorSubject<BreakpointState>({ matches: !!options.handset, breakpoints: {} });
    await TestBed.configureTestingModule({
      imports: [Shell],
      providers: [
        // Une route réelle pour que le clic sur une entrée du menu navigue.
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
        { provide: BreakpointObserver, useValue: { observe: () => screen } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(Shell);
    await fixture.whenStable();
    const sidenav = fixture.debugElement.query(By.directive(MatSidenav))?.componentInstance as
      | MatSidenav
      | undefined;
    return { html: fixture.nativeElement as HTMLElement, sidenav, fixture };
  }

  it('shows the navigation and the connected user', async () => {
    const { html, sidenav } = await render({ roles: ['planner'] });
    expect(html.querySelector('.brand')?.textContent).toContain('PlanIt');
    expect(html.querySelectorAll('mat-nav-list a').length).toBe(7);
    expect(sidenav?.opened).toBe(true);
    expect(html.querySelector('.user')?.textContent).toContain('Planner Demo');
    expect(html.querySelector('.user')?.textContent).toContain('Planificateur');
  });

  it('hides the planning and the fleet from pilots and shows them their space', async () => {
    const { html } = await render({ roles: ['pilot'] });
    expect(html.querySelector('a[href="/planning"]')).toBeNull();
    expect(html.querySelector('a[href="/aircraft"]')).toBeNull();
    expect(html.querySelector('a[href="/my-space"]')?.textContent).toContain('Mon espace');
    expect(html.querySelector('a[href="/my-planning"]')?.textContent).toContain('Mon planning');
    expect(html.querySelectorAll('mat-nav-list a').length).toBe(7);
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

  it('keeps the menu open beside the content on a large screen', async () => {
    const { sidenav } = await render({ roles: ['pilot'] });
    expect(sidenav?.mode).toBe('side');
    expect(sidenav?.opened).toBe(true);
  });

  it('opens the menu over the content on a phone, and closes it after a choice', async () => {
    const { html, sidenav, fixture } = await render({ roles: ['pilot'], handset: true });
    expect(sidenav?.mode).toBe('over');
    expect(sidenav?.opened).toBe(false);

    html.querySelector<HTMLButtonElement>('button[aria-label="Afficher ou masquer le menu"]')!.click();
    await fixture.whenStable();
    expect(sidenav?.opened).toBe(true);

    html.querySelector<HTMLAnchorElement>('a[href="/my-planning"]')!.click();
    await fixture.whenStable();
    expect(sidenav?.opened).toBe(false);
  });
});
