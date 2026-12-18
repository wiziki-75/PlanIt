import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ProblemDetail } from '../api/api.models';
import { NotificationService } from '../notification/notification.service';

/** À mettre sur une requête dont l'appelant affiche lui-même l'erreur (formulaires de connexion). */
export const SKIP_ERROR_NOTIFICATION = new HttpContextToken<boolean>(() => false);

/** Traduit une erreur HTTP en message lisible pour l'utilisateur. */
export function describeHttpError(error: HttpErrorResponse): string {
  if (error.status === 0) {
    return 'Impossible de joindre le serveur. Vérifiez que le backend est démarré.';
  }
  if (error.status === 401) {
    return 'Votre session a expiré. Reconnectez-vous.';
  }
  if (error.status === 403) {
    return "Votre rôle ne vous permet pas d'effectuer cette action.";
  }
  const problem = error.error as ProblemDetail | null;
  if (problem && typeof problem === 'object' && (problem.detail || problem.title)) {
    return problem.detail ?? problem.title ?? '';
  }
  if (error.status >= 500) {
    return 'Erreur du serveur. Réessayez plus tard.';
  }
  return `Erreur ${error.status} : ${error.statusText || 'requête refusée'}`;
}

/**
 * Affiche toute erreur HTTP dans une notification, puis la propage :
 * les composants peuvent encore réagir (état vide, réessayer...).
 */
export const httpErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const notifications = inject(NotificationService);
  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && !req.context.get(SKIP_ERROR_NOTIFICATION)) {
        notifications.error(describeHttpError(error));
      }
      return throwError(() => error);
    }),
  );
};
