import { HttpClient, HttpContext, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ProblemDetail } from '../api/api.models';
import { SKIP_ERROR_NOTIFICATION } from '../error/http-error.interceptor';
import { APP_ROLES, AppRole, KEYCLOAK, KEYCLOAK_LOGOUT_URL, KEYCLOAK_TOKEN_URL } from './auth.config';

/** Contenu du jeton d'accès Keycloak utile à l'application. */
interface TokenClaims {
  sub?: string;
  preferred_username?: string;
  email?: string;
  given_name?: string;
  family_name?: string;
  realm_access?: { roles?: string[] };
}

/** Réponse de Keycloak (endpoint token). */
interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  refresh_expires_in: number;
}

/** Session conservée dans le navigateur (localStorage) : elle survit au rechargement de la page. */
interface Session {
  accessToken: string;
  refreshToken: string;
  /** Instants d'expiration, en millisecondes. */
  expiresAt: number;
  refreshExpiresAt: number;
}

/** Formulaire d'inscription. */
export interface Registration {
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  password: string;
}

/** Erreur à afficher dans un formulaire ; field désigne le champ fautif, s'il est connu. */
export class AuthError extends Error {
  constructor(
    message: string,
    readonly field?: 'username' | 'email',
  ) {
    super(message);
  }
}

const STORAGE_KEY = 'planit.session';
/** Ces appels gèrent leurs erreurs dans le formulaire : pas de notification en plus. */
const SILENT = { context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true) };

/**
 * Connexion de l'utilisateur. Les pages /login et /register de PlanIt envoient l'identifiant et le mot
 * de passe à Keycloak, qui renvoie les jetons. Le jeton d'accès est ajouté aux appels de l'API par
 * authInterceptor et renouvelé automatiquement ; la session est gardée dans le navigateur.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly session = signal<Session | undefined>(loadSession());
  private readonly claims = computed(() => {
    const session = this.session();
    return session ? decodeJwt(session.accessToken) : undefined;
  });
  private refreshing?: Promise<string | undefined>;

  readonly authenticated = computed(() => this.session() !== undefined);
  /** Identifiant Keycloak du compte connecté (claim sub), ou '' si personne n'est connecté. */
  readonly userId = computed(() => this.claims()?.sub ?? '');
  readonly username = computed(() => this.claims()?.preferred_username ?? '');
  readonly email = computed(() => this.claims()?.email ?? '');
  readonly fullName = computed(() => {
    const claims = this.claims();
    const name = [claims?.given_name, claims?.family_name].filter(Boolean).join(' ');
    return name || this.username();
  });

  /** Rôles PlanIt de l'utilisateur (admin, planner, pilot). */
  readonly roles = computed<AppRole[]>(() => {
    const realmRoles = this.claims()?.realm_access?.roles ?? [];
    return APP_ROLES.filter((role) => realmRoles.includes(role));
  });

  /** Vrai si l'utilisateur a au moins un rôle PlanIt : sinon son compte attend une validation. */
  readonly hasAppRole = computed(() => this.roles().length > 0);

  hasRole(role: AppRole): boolean {
    return this.roles().includes(role);
  }

  /** Connexion avec l'identifiant (ou l'e-mail) et le mot de passe. Lève une AuthError en cas d'échec. */
  async login(username: string, password: string): Promise<void> {
    const body = new HttpParams({
      fromObject: { grant_type: 'password', client_id: KEYCLOAK.clientId, scope: 'openid', username, password },
    });
    try {
      this.store(await firstValueFrom(this.http.post<TokenResponse>(KEYCLOAK_TOKEN_URL, body, SILENT)));
    } catch (error) {
      throw new AuthError(loginErrorMessage(error));
    }
  }

  /** Crée le compte (par l'API), puis connecte l'utilisateur. Lève une AuthError en cas d'échec. */
  async register(registration: Registration): Promise<void> {
    try {
      await firstValueFrom(this.http.post<void>('/api/auth/register', registration, SILENT));
    } catch (error) {
      throw registrationError(error);
    }
    await this.login(registration.username, registration.password);
  }

  /** Ferme la session (aussi dans Keycloak) et revient à la page de connexion. */
  async logout(): Promise<void> {
    const session = this.session();
    this.clear();
    await this.router.navigateByUrl('/login');
    if (session) {
      const body = new HttpParams({
        fromObject: { client_id: KEYCLOAK.clientId, refresh_token: session.refreshToken },
      });
      // Sans importance si Keycloak ne répond pas : la session locale est déjà fermée.
      this.http.post(KEYCLOAK_LOGOUT_URL, body, SILENT).subscribe({ error: () => undefined });
    }
  }

  /** Jeton d'accès valide pour au moins 30 secondes (renouvelé si besoin), ou undefined si déconnecté. */
  token(): Promise<string | undefined> {
    const session = this.session();
    if (!session) {
      return Promise.resolve(undefined);
    }
    if (session.expiresAt - Date.now() > 30_000) {
      return Promise.resolve(session.accessToken);
    }
    // Un seul renouvellement à la fois, même si plusieurs appels partent ensemble.
    this.refreshing ??= this.refresh(session).finally(() => (this.refreshing = undefined));
    return this.refreshing;
  }

  private async refresh(session: Session): Promise<string | undefined> {
    const body = new HttpParams({
      fromObject: { grant_type: 'refresh_token', client_id: KEYCLOAK.clientId, refresh_token: session.refreshToken },
    });
    try {
      return this.store(await firstValueFrom(this.http.post<TokenResponse>(KEYCLOAK_TOKEN_URL, body, SILENT)));
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status !== 0) {
        // Session terminée (expirée ou fermée dans Keycloak) : retour à la connexion.
        this.clear();
        await this.router.navigate(['/login'], { queryParams: { redirect: this.router.url } });
      }
      return undefined;
    }
  }

  private store(response: TokenResponse): string {
    const now = Date.now();
    const session: Session = {
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      expiresAt: now + response.expires_in * 1000,
      refreshExpiresAt: response.refresh_expires_in > 0 ? now + response.refresh_expires_in * 1000 : Infinity,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    this.session.set(session);
    return session.accessToken;
  }

  private clear(): void {
    localStorage.removeItem(STORAGE_KEY);
    this.session.set(undefined);
  }
}

/** Session enregistrée, si elle peut encore être renouvelée. */
function loadSession(): Session | undefined {
  try {
    const session = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Session | null;
    if (session && (session.refreshExpiresAt ?? 0) > Date.now()) {
      return session;
    }
  } catch {
    // contenu illisible : on l'oublie
  }
  localStorage.removeItem(STORAGE_KEY);
  return undefined;
}

/** Contenu (payload) d'un JWT. La signature est vérifiée par l'API, pas ici. */
function decodeJwt(token: string): TokenClaims {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as TokenClaims;
  } catch {
    return {};
  }
}

function loginErrorMessage(error: unknown): string {
  if (!(error instanceof HttpErrorResponse) || error.status === 0) {
    return "Le service de connexion (Keycloak) est injoignable. Vérifiez qu'il est démarré.";
  }
  const description = String(error.error?.error_description ?? '');
  if (description.includes('disabled')) {
    return 'Ce compte est désactivé.';
  }
  if (error.error?.error === 'invalid_grant' && !description.includes('not fully set up')) {
    return 'Identifiant ou mot de passe incorrect.';
  }
  return 'Connexion impossible pour ce compte. Contactez un administrateur.';
}

function registrationError(error: unknown): AuthError {
  if (!(error instanceof HttpErrorResponse) || error.status === 0) {
    return new AuthError("Impossible de joindre le serveur. Vérifiez que le backend est démarré.");
  }
  const problem = error.error as (ProblemDetail & { field?: string }) | null;
  if (error.status === 409 && problem?.field === 'email') {
    return new AuthError('Un compte existe déjà avec cet e-mail.', 'email');
  }
  if (error.status === 409) {
    return new AuthError('Cet identifiant est déjà pris.', 'username');
  }
  if (error.status === 503) {
    return new AuthError('Le service de connexion (Keycloak) est injoignable. Réessayez plus tard.');
  }
  if (error.status === 400) {
    return new AuthError('Formulaire invalide : vérifiez les champs.');
  }
  return new AuthError(problem?.detail ?? "L'inscription a échoué. Réessayez plus tard.");
}
