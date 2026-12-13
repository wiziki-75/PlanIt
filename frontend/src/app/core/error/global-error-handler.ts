import { HttpErrorResponse } from '@angular/common/http';
import { ErrorHandler, Injectable, inject } from '@angular/core';
import { NotificationService } from '../notification/notification.service';

/**
 * Gestion globale des erreurs non interceptées (bugs, exceptions dans un composant...).
 * Les erreurs HTTP sont déjà notifiées par httpErrorInterceptor : on ne les notifie pas deux fois.
 */
@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private readonly notifications = inject(NotificationService);

  handleError(error: unknown): void {
    console.error(error);
    if (error instanceof HttpErrorResponse) {
      return;
    }
    this.notifications.error('Une erreur inattendue est survenue.');
  }
}
