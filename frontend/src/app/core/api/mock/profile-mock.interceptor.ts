import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { delay, Observable, of, throwError } from 'rxjs';
import { UpdateProfileRequest, UserProfile } from '../api.models';

/**
 * Fausse API pour /api/me/profile, en attendant le backend de PLANIT-2 / PLANIT-3.
 * Active uniquement en développement (voir app.config.ts). À supprimer quand l'API est prête.
 *
 * Choisir l'utilisateur simulé dans la console du navigateur, puis recharger :
 *   localStorage.setItem('planit.mockUser', 'admin')            // pas de bloc pilote
 *   localStorage.setItem('planit.mockUser', 'pilot')            // visite médicale valide
 *   localStorage.setItem('planit.mockUser', 'pilot-expiring')   // expire dans moins de 30 jours
 *   localStorage.setItem('planit.mockUser', 'pilot-expired')    // visite médicale expirée
 */
export type MockUser = 'admin' | 'pilot' | 'pilot-expiring' | 'pilot-expired';

const STORAGE_KEY = 'planit.mockUser';
const LATENCY_MS = 400;

function isoDateInDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function mockProfile(user: MockUser): UserProfile {
  if (user === 'admin') {
    return {
      id: 1,
      firstName: 'Admin',
      lastName: 'Demo',
      email: 'admin.demo@planit.local',
      role: 'ADMIN',
      pilot: null,
    };
  }
  const medicalInDays = { pilot: 240, 'pilot-expiring': 12, 'pilot-expired': -5 }[user];
  return {
    id: 3,
    firstName: 'Claire',
    lastName: 'Martin',
    email: 'claire.martin@planit.local',
    role: 'PILOT',
    pilot: {
      birthDate: '1986-04-17',
      rank: 'CAPTAIN',
      medicalExpiryDate: isoDateInDays(medicalInDays),
      flightHours: 8420,
      qualifications: ['A320', 'A321', 'A330'],
    },
  };
}

function readMockUser(): MockUser {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === 'admin' || value === 'pilot-expiring' || value === 'pilot-expired') {
      return value;
    }
  } catch {
    // localStorage indisponible : on garde la valeur par défaut.
  }
  return 'pilot';
}

let current: UserProfile | null = null;

/** Imite la validation du backend : 400 au format Problem Details, avec les champs en erreur. */
function validate(request: UpdateProfileRequest): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of ['firstName', 'lastName'] as const) {
    const value = request[field]?.trim() ?? '';
    if (!value) errors[field] = 'must not be blank';
    else if (value.length > 100) errors[field] = 'size must be between 1 and 100';
  }
  return errors;
}

export const profileMockInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.url !== '/api/me/profile') {
    return next(req);
  }
  current ??= mockProfile(readMockUser());

  let response: Observable<HttpResponse<UserProfile>>;
  if (req.method === 'GET') {
    response = of(new HttpResponse({ status: 200, body: current }));
  } else if (req.method === 'PUT') {
    const body = req.body as UpdateProfileRequest;
    const errors = validate(body);
    if (Object.keys(errors).length > 0) {
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            statusText: 'Bad Request',
            url: req.url,
            error: {
              status: 400,
              title: 'Bad Request',
              detail: 'Invalid request content.',
              errors,
            },
          }),
      ).pipe(delay(LATENCY_MS));
    }
    current = { ...current, firstName: body.firstName.trim(), lastName: body.lastName.trim() };
    response = of(new HttpResponse({ status: 200, body: current }));
  } else {
    return next(req);
  }
  return response.pipe(delay(LATENCY_MS));
};
