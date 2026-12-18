import { Component, computed, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Flight } from '../../core/api/api.models';
import { Alert, DayIndicators } from './planning.rules';

/** Indicateurs du jour affiché et liste des alertes (un clic ouvre le vol concerné). */
@Component({
  selector: 'app-day-indicators',
  imports: [MatIconModule],
  template: `
    <div class="tiles">
      @for (tile of tiles(); track tile.label) {
        <div class="tile">
          <span class="label"><mat-icon inline>{{ tile.icon }}</mat-icon>{{ tile.label }}</span>
          <strong>{{ tile.value }}</strong>
          <span class="note">{{ tile.note }}</span>
        </div>
      }
    </div>
    @if (indicators().alerts.length) {
      <ul aria-label="Alertes du jour">
        @for (alert of indicators().alerts; track alert.flight.id) {
          <li>
            <button type="button" [class]="alert.kind" (click)="flightSelect.emit(alert.flight)">
              <mat-icon inline>{{ alert.kind === 'warning' ? 'visibility' : 'warning' }}</mat-icon>
              <strong>{{ alert.flight.flightNumber }}</strong>
              <span [title]="alert.reasons.join('\n')">
                {{ alert.reasons[0] }}{{ alert.reasons.length > 1 ? ' (+' + (alert.reasons.length - 1) + ')' : '' }}
              </span>
            </button>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .tiles {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
    }
    .tile {
      display: flex;
      flex-direction: column;
      padding: 12px 16px;
      border-radius: 12px;
      background: var(--mat-sys-surface-container-lowest);
      box-shadow: var(--mat-sys-level1);
    }
    .tile strong {
      font: var(--mat-sys-headline-medium);
    }
    .label,
    .note {
      color: var(--mat-sys-on-surface-variant);
    }
    .label {
      display: flex;
      align-items: center;
      gap: 6px;
      font: var(--mat-sys-label-large);
    }
    .note {
      font: var(--mat-sys-body-small);
    }
    ul {
      list-style: none;
      margin: 12px 0 0;
      padding: 4px;
      max-height: 108px;
      overflow: auto;
      border-radius: 12px;
      background: var(--mat-sys-surface-container-lowest);
      box-shadow: var(--mat-sys-level1);
    }
    li + li {
      margin-top: 2px;
    }
    button {
      display: flex;
      align-items: center;
      gap: 8px;
      width: 100%;
      padding: 5px 10px;
      border: 0;
      border-radius: 8px;
      background: var(--planit-danger-container);
      color: var(--planit-on-danger);
      font: var(--mat-sys-body-medium);
      text-align: left;
      cursor: pointer;
    }
    /* mat-icon « inline » hérite de la largeur de son parent : ici, tout le bouton. */
    button mat-icon {
      flex: none;
      width: auto;
    }
    button.warning {
      background: var(--planit-warning-container);
      color: var(--planit-on-warning);
    }
    button:hover,
    button:focus-visible {
      filter: brightness(0.95);
    }
  `,
})
export class DayIndicatorsPanel {
  readonly indicators = input.required<DayIndicators>();
  readonly flightSelect = output<Flight>();

  protected readonly tiles = computed(() => {
    const i = this.indicators();
    const flightNotes = [
      i.startedBefore ? `dont ${i.startedBefore} parti(s) la veille` : '',
      i.cancelled ? `+ ${i.cancelled} annulé(s)` : '',
    ].filter(Boolean);
    const count = (kind: Alert['kind']) => i.alerts.filter((a) => a.kind === kind).length;
    return [
      {
        label: 'Vols du jour',
        icon: 'flight_takeoff',
        value: i.flights,
        note: flightNotes.join(' · ') || 'aucun vol annulé',
      },
      {
        label: 'Retards',
        icon: 'schedule',
        value: i.delayed,
        note: i.maxDelay ? `jusqu'à ${i.maxDelay} min` : 'aucun retard annoncé',
      },
      {
        label: 'Avions disponibles',
        icon: 'airplanemode_active',
        value: `${i.available} / ${i.fleet}`,
        note: i.available === i.fleet ? 'aucune maintenance' : `${i.fleet - i.available} en maintenance`,
      },
      {
        label: 'Alertes',
        icon: 'warning',
        value: i.alerts.length,
        note: i.alerts.length
          ? `${count('conflict')} en conflit · ${count('unassigned')} sans avion · ${count('warning')} à surveiller`
          : 'aucun problème sur les vols du jour',
      },
    ];
  });
}
