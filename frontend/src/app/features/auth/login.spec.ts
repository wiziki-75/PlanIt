import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { AuthError } from '../../core/auth/auth.service';
import { fakeAuthService } from '../../core/auth/auth.testing';
import { Login, safeRedirect } from './login';

describe('Login', () => {
  async function render(redirect?: string) {
    const auth = fakeAuthService({ authenticated: false });
    TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(Login);
    if (redirect) {
      fixture.componentRef.setInput('redirect', redirect);
    }
    await fixture.whenStable();
    const html = fixture.nativeElement as HTMLElement;
    const type = (selector: string, value: string) => {
      const input = html.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const submit = async () => {
      html.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { auth, navigate, html, type, submit };
  }

  it('logs in and opens the requested page', async () => {
    const { auth, navigate, type, submit } = await render('/pilots');
    type('input[formControlName=username]', 'claire.martin');
    type('input[formControlName=password]', 'pilot');
    await submit();
    expect(auth.login).toHaveBeenCalledWith('claire.martin', 'pilot');
    expect(navigate).toHaveBeenCalledWith('/pilots');
  });

  it('shows why the login failed', async () => {
    const { auth, navigate, html, type, submit } = await render();
    auth.login.mockRejectedValueOnce(new AuthError('Identifiant ou mot de passe incorrect.'));
    type('input[formControlName=username]', 'claire.martin');
    type('input[formControlName=password]', 'wrong');
    await submit();
    expect(html.querySelector('.error')?.textContent).toContain('Identifiant ou mot de passe incorrect.');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('does not call Keycloak with an empty form', async () => {
    const { auth, submit } = await render();
    await submit();
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('only follows redirects inside the application', () => {
    expect(safeRedirect('/pilots?x=1')).toBe('/pilots?x=1');
    expect(safeRedirect('//evil.example')).toBe('/');
    expect(safeRedirect('https://evil.example')).toBe('/');
    expect(safeRedirect(undefined)).toBe('/');
  });
});
