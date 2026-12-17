import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable } from 'rxjs';

/** Point unique pour afficher un message à l'utilisateur. */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);

  success(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 3000 });
  }

  /** Message avec un bouton « Annuler ». Émet si l'utilisateur clique dessus. */
  undoable(message: string): Observable<void> {
    return this.snackBar.open(message, 'Annuler', { duration: 8000 }).onAction();
  }

  dismiss(): void {
    this.snackBar.dismiss();
  }

  error(message: string): void {
    this.snackBar.open(message, 'Fermer', { duration: 6000, panelClass: 'snackbar-error' });
  }
}
