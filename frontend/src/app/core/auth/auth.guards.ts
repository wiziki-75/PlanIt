import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Pages réservées aux utilisateurs connectés : sinon, page de connexion, puis retour sur la page demandée. */
export const authGuard: CanActivateFn = (_route, state) => {
  if (inject(AuthService).authenticated()) {
    return true;
  }
  const queryParams = state.url && state.url !== '/' ? { redirect: state.url } : {};
  return inject(Router).createUrlTree(['/login'], { queryParams });
};

/** Pages de connexion et d'inscription : inutiles si l'utilisateur est déjà connecté. */
export const anonymousGuard: CanActivateFn = () =>
  inject(AuthService).authenticated() ? inject(Router).createUrlTree(['/']) : true;

/** Pages réservées aux comptes qui ont un rôle PlanIt : un compte tout juste inscrit attend sa validation. */
export const appRoleGuard: CanActivateFn = () =>
  inject(AuthService).hasAppRole() ? true : inject(Router).createUrlTree(['/pending']);

/**
 * Page d'accueil : la page de connexion pour un visiteur, l'espace pilote pour un pilote,
 * la liste des vols pour les autres comptes.
 */
export function homeRedirect(): string {
  const auth = inject(AuthService);
  if (!auth.authenticated()) return '/login';
  const pilotOnly = auth.hasRole('pilot') && !auth.hasRole('admin') && !auth.hasRole('planner');
  return pilotOnly ? '/my-space' : '/flights';
}

/** Espace pilote : réservé aux pilotes. Les autres comptes sont renvoyés sur la liste des vols. */
export const pilotGuard: CanActivateFn = () =>
  inject(AuthService).hasRole('pilot') ? true : inject(Router).createUrlTree(['/flights']);

/** Pages de gestion (planning) : admin et planificateur seulement. Un pilote est renvoyé sur la liste des vols. */
export const plannerGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.hasRole('admin') || auth.hasRole('planner') ? true : inject(Router).createUrlTree(['/flights']);
};
