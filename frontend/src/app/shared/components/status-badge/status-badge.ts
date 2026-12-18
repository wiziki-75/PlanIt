import { Component, input } from '@angular/core';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

/** Pastille colorée pour afficher un statut (vol, avion...). */
@Component({
  selector: 'app-status-badge',
  template: `<span class="badge" [class]="'badge tone-' + tone()">{{ label() }}</span>`,
  styles: `
    .badge {
      display: inline-block;
      padding: 2px 10px;
      border-radius: 999px;
      font: var(--mat-sys-label-medium);
      white-space: nowrap;
    }
    .tone-neutral {
      background: var(--mat-sys-surface-container-high);
      color: var(--mat-sys-on-surface);
    }
    .tone-info {
      background: var(--planit-info-container);
      color: var(--planit-on-info);
    }
    .tone-success {
      background: var(--planit-success-container);
      color: var(--planit-on-success);
    }
    .tone-warning {
      background: var(--planit-warning-container);
      color: var(--planit-on-warning);
    }
    .tone-danger {
      background: var(--planit-danger-container);
      color: var(--planit-on-danger);
    }
  `,
})
export class StatusBadge {
  readonly label = input.required<string>();
  readonly tone = input<BadgeTone>('neutral');
}
