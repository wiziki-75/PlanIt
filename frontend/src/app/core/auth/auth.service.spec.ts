import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { KEYCLOAK_LOGOUT_URL, KEYCLOAK_TOKEN_URL } from './auth.config';
import { AuthError, AuthService } from './auth.service';

/** Jeton factice : seul son contenu (payload) est lu par le front. */
function jwt(claims: object): string {
  const payload = btoa(JSON.stringify(claims)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `header.${payload}.signature`;
}

const CLAIRE = jwt({
  preferred_username: 'claire.martin',
  email: 'claire.martin@planit.demo',
  given_name: 'Claire',
  family_name: 'Martin',
  realm_access: { roles: ['pilot', 'offline_access'] },
});

function tokens(accessToken = CLAIRE, expiresIn = 300) {
  return { access_token: accessToken, refresh_token: 'refresh', expires_in: expiresIn, refresh_expires_in: 1800 };
}

describe('AuthService', () => {
  function setUp() {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'login', children: [] }]), provideHttpClient(), provideHttpClientTesting()],
    });
    return { auth: TestBed.inject(AuthService), backend: TestBed.inject(HttpTestingController) };
  }

  /** Attend que la requête soit partie (les appels passent par des promesses). */
  async function next(backend: HttpTestingController, url: string) {
    await new Promise((resolve) => setTimeout(resolve));
    return backend.expectOne(url);
  }

  const tokenRequest = (req: HttpRequest<unknown>) => req.url === KEYCLOAK_TOKEN_URL;

  beforeEach(() => localStorage.clear());

  it('logs in with Keycloak and reads the user from the token', async () => {
    const { auth, backend } = setUp();
    const done = auth.login('claire.martin', 'pilot');
    const request = await next(backend, KEYCLOAK_TOKEN_URL);
    const body = request.request.body.toString();
    expect(body).toContain('grant_type=password');
    expect(body).toContain('client_id=planit-frontend');
    expect(body).toContain('username=claire.martin');
    request.flush(tokens());
    await done;

    expect(auth.authenticated()).toBe(true);
    expect(auth.fullName()).toBe('Claire Martin');
    expect(auth.roles()).toEqual(['pilot']);
    expect(await auth.token()).toBe(CLAIRE);
  });

  it('keeps the session after a page reload', async () => {
    const { auth, backend } = setUp();
    const done = auth.login('claire.martin', 'pilot');
    (await next(backend, KEYCLOAK_TOKEN_URL)).flush(tokens());
    await done;

    TestBed.resetTestingModule();
    expect(setUp().auth.username()).toBe('claire.martin');
  });

  it('explains a wrong password', async () => {
    const { auth, backend } = setUp();
    const done = auth.login('claire.martin', 'nope');
    (await next(backend, KEYCLOAK_TOKEN_URL)).flush(
      { error: 'invalid_grant', error_description: 'Invalid user credentials' },
      { status: 401, statusText: 'Unauthorized' },
    );
    await expect(done).rejects.toThrow('Identifiant ou mot de passe incorrect.');
    expect(auth.authenticated()).toBe(false);
  });

  it('renews an expired access token only once for simultaneous calls', async () => {
    const { auth, backend } = setUp();
    const done = auth.login('claire.martin', 'pilot');
    (await next(backend, KEYCLOAK_TOKEN_URL)).flush(tokens(CLAIRE, 10));
    await done;

    const [first, second] = [auth.token(), auth.token()];
    await new Promise((resolve) => setTimeout(resolve));
    const refresh = backend.match(tokenRequest);
    expect(refresh.length).toBe(1);
    expect(refresh[0].request.body.toString()).toContain('grant_type=refresh_token');
    const renewed = jwt({ preferred_username: 'claire.martin' });
    refresh[0].flush(tokens(renewed));
    expect(await first).toBe(renewed);
    expect(await second).toBe(renewed);
  });

  it('creates the account, then logs in', async () => {
    const { auth, backend } = setUp();
    const done = auth.register({
      username: 'jean.dupont',
      email: 'jean@example.com',
      firstName: 'Jean',
      lastName: 'Dupont',
      password: 'S3cret!pass',
    });
    (await next(backend, '/api/auth/register')).flush(null, { status: 201, statusText: 'Created' });
    (await next(backend, KEYCLOAK_TOKEN_URL)).flush(tokens(jwt({ preferred_username: 'jean.dupont' })));
    await done;
    expect(auth.username()).toBe('jean.dupont');
    expect(auth.hasAppRole()).toBe(false);
  });

  it('points to the field already used when registering', async () => {
    const { auth, backend } = setUp();
    const done = auth.register({ username: 'x', email: 'claire.martin@planit.demo' } as never);
    (await next(backend, '/api/auth/register')).flush(
      { status: 409, field: 'email' },
      { status: 409, statusText: 'Conflict' },
    );
    const error = await done.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AuthError);
    expect((error as AuthError).field).toBe('email');
  });

  it('logs out and returns to the login page', async () => {
    const { auth, backend } = setUp();
    const done = auth.login('claire.martin', 'pilot');
    (await next(backend, KEYCLOAK_TOKEN_URL)).flush(tokens());
    await done;

    await auth.logout();
    expect(auth.authenticated()).toBe(false);
    expect(localStorage.getItem('planit.session')).toBeNull();
    expect(TestBed.inject(Router).url).toBe('/login');
    backend.expectOne(KEYCLOAK_LOGOUT_URL).flush(null);
  });
});
