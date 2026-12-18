import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

export interface ConfirmDialogData {
  title: string;
  message: string;
  /** Lignes affichées sous le message (ex. les vols concernés). */
  details?: string[];
  /** Affiche le message comme un avertissement. */
  warning?: boolean;
  confirmLabel: string;
  /** Pour un simple avertissement à acquitter : seul le bouton de confirmation est affiché. */
  hideCancel?: boolean;
}

/** Fenêtre de confirmation. Se ferme avec `true` si l'utilisateur confirme. */
@Component({
  selector: 'app-confirm-dialog',
  imports: [MatButtonModule, MatDialogModule, MatIconModule],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>
      <p [class.warning]="data.warning">
        @if (data.warning) {
          <mat-icon>warning</mat-icon>
        }
        <span>{{ data.message }}</span>
      </p>
      @if (data.details?.length) {
        <ul>
          @for (line of data.details; track $index) {
            <li>{{ line }}</li>
          }
        </ul>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      @if (!data.hideCancel) {
        <button mat-button [mat-dialog-close]="false">Annuler</button>
      }
      <button mat-flat-button [mat-dialog-close]="true">{{ data.confirmLabel }}</button>
    </mat-dialog-actions>
  `,
  styles: `
    p {
      display: flex;
      gap: 8px;
      align-items: flex-start;
    }
    .warning {
      color: var(--planit-on-warning);
    }
  `,
})
export class ConfirmDialog {
  protected readonly data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
}
