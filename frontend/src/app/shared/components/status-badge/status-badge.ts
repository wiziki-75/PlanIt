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
      background: #dbeafe;
      color: #1e40af;
    }
    .tone-success {
      background: #dcfce7;
      color: #166534;
    }
    .tone-warning {
      background: #fef3c7;
      color: #92400e;
    }
    .tone-danger {
      background: #fee2e2;
      color: #991b1b;
    }
  `,
})
export class StatusBadge {
  readonly label = input.required<string>();
  readonly tone = input<BadgeTone>('neutral');
}
