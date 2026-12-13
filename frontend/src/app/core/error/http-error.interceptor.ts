import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ProblemDetail } from '../api/api.models';
import { NotificationService } from '../notification/notification.service';

/** Traduit une erreur HTTP en message lisible pour l'utilisateur. */
export function describeHttpError(error: HttpErrorResponse): string {
  if (error.status === 0) {
    return 'Impossible de joindre le serveur. Vérifiez que le backend est démarré.';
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
      if (error instanceof HttpErrorResponse) {
        notifications.error(describeHttpError(error));
      }
      return throwError(() => error);
    }),
  );
};
