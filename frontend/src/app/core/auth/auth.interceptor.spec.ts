import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { fakeAuthService } from './auth.testing';

describe('authInterceptor', () => {
  function setUp(authenticated: boolean) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: fakeAuthService({ authenticated, token: 'abc' }) },
      ],
    });
    return { http: TestBed.inject(HttpClient), backend: TestBed.inject(HttpTestingController) };
  }

  /** Le jeton est obtenu de façon asynchrone : on laisse partir la requête avant de la vérifier. */
  async function sent(backend: HttpTestingController, url: string) {
    await new Promise((resolve) => setTimeout(resolve));
    return backend.expectOne(url);
  }

  it('adds the Keycloak token to API calls', async () => {
    const { http, backend } = setUp(true);
    const response = firstValueFrom(http.get('/api/flights'));
    const request = await sent(backend, '/api/flights');
    expect(request.request.headers.get('Authorization')).toBe('Bearer abc');
    request.flush([]);
    await response;
  });

  it('does not add a token to other URLs', async () => {
    const { http, backend } = setUp(true);
    const response = firstValueFrom(http.get('/assets/config.json', { responseType: 'text' }));
    const request = backend.expectOne('/assets/config.json');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush('');
    await response;
  });

  it('sends API calls without a token when nobody is logged in', async () => {
    const { http, backend } = setUp(false);
    const response = firstValueFrom(http.get('/api/flights'));
    const request = await sent(backend, '/api/flights');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush([]);
    await response;
  });
});
