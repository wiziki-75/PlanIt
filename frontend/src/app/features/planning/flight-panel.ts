import { Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { Flight } from '../../core/api/api.models';
import { AirportTimePipe } from '../../shared/airport-time.pipe';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { FLIGHT_STATUS } from '../../shared/labels';
import { flightDuration, isCancellable } from '../flights/flight.rules';
import { AircraftSuggestion, Issue } from './planning.issues';
import { FlightMove } from './planning-gantt';

/** Aide au choix d'un autre avion, pour un vol sans avion ou qui a un problème. */
export interface Suggestions {
  aircraft: AircraftSuggestion[];
  /** Le conflit vient des pilotes ou des horaires : aucun avion ne peut le régler. */
  blocked: boolean;
}

/** Détail d'un vol choisi sur le planning. Horaires à l'heure locale de chaque aéroport, comme dans la liste. */
@Component({
  selector: 'app-flight-panel',
  imports: [AirportTimePipe, MatButtonModule, MatIconModule, RouterLink, StatusBadge],
  template: `
    @let f = flight();
    <header>
      <h2>Vol {{ f.flightNumber }}</h2>
      <app-status-badge [label]="status().label" [tone]="status().tone" />
      <button mat-icon-button aria-label="Fermer le détail" (click)="closed.emit()">
        <mat-icon>close</mat-icon>
      </button>
    </header>

    @if (conflicts().length) {
      <div class="conflicts" role="alert">
        <strong><mat-icon inline>warning</mat-icon>{{ conflicts().length > 1 ? 'Conflits' : 'Conflit' }}</strong>
        @for (conflict of conflicts(); track $index) {
          <p>{{ conflict.message }}</p>
        }
      </div>
    }
    @if (warnings().length) {
      <div class="conflicts warnings">
        <strong><mat-icon inline>visibility</mat-icon>À surveiller</strong>
        @for (warning of warnings(); track $index) {
          <p>{{ warning.message }}</p>
        }
      </div>
    }

    @if (suggestions(); as s) {
      <section aria-labelledby="suggestions-title">
        <h3 id="suggestions-title">Avions possibles</h3>
        @if (s.blocked) {
          <p>Un autre avion ne règle pas ce conflit. Changez l'équipage ou l'horaire avec « Modifier / affecter ».</p>
        } @else if (!s.aircraft.length) {
          <p>Aucun autre avion possible sur ce créneau.</p>
        } @else {
          <ul>
            @for (item of s.aircraft; track item.aircraft.id) {
              <li>
                <div>
                  <strong>{{ item.aircraft.registration }}</strong> · {{ item.aircraft.model }}
                  @for (warning of item.warnings; track $index) {
                    <small [title]="warning.message">{{ warning.label }}</small>
                  }
                </div>
                <button
                  mat-button
                  [disabled]="!canMove()"
                  [attr.aria-label]="'Affecter ' + item.aircraft.registration"
                  (click)="assign.emit({ flight: f, aircraft: item.aircraft })"
                >
                  Affecter
                </button>
              </li>
            }
          </ul>
        }
      </section>
    }

    <dl>
      <dt>Départ</dt>
      <dd>
        {{ f.departureAirport.city }} ({{ f.departureAirport.iataCode }})<br />
        {{ f.scheduledDeparture | airportTime: f.departureAirport.timezone : 'short' : true }}
        @if (f.delayMinutes > 0) {
          <br />Estimé : {{ f.estimatedDeparture | airportTime: f.departureAirport.timezone }}
        }
      </dd>
      <dt>Arrivée</dt>
      <dd>
        {{ f.arrivalAirport.city }} ({{ f.arrivalAirport.iataCode }})<br />
        {{ f.scheduledArrival | airportTime: f.arrivalAirport.timezone : 'short' : true }}
        @if (f.delayMinutes > 0) {
          <br />Estimé : {{ f.estimatedArrival | airportTime: f.arrivalAirport.timezone }}
        }
      </dd>
      <dt>Durée</dt>
      <dd>{{ duration() }}</dd>
      @if (f.delayMinutes > 0) {
        <dt>Retard</dt>
        <dd>{{ f.delayMinutes }} min</dd>
      }
      <dt>Avion</dt>
      <dd>
        @if (f.aircraft; as a) {
          <a [routerLink]="['/aircraft', a.id]">{{ a.registration }}</a> · {{ a.model }}
        } @else {
          Non affecté
        }
      </dd>
      <dt>Commandant de bord</dt>
      <dd>{{ f.captain?.fullName ?? 'Non affecté' }}</dd>
      <dt>Copilote</dt>
      <dd>{{ f.firstOfficer?.fullName ?? 'Non affecté' }}</dd>
    </dl>

    <footer>
      <button mat-flat-button [disabled]="!formReady()" (click)="edit.emit(f)">
        <mat-icon>edit</mat-icon>
        Modifier / affecter
      </button>
      @if (cancellable()) {
        <button mat-button (click)="cancelFlight.emit(f)">Annuler le vol</button>
      }
    </footer>
  `,
  styles: `
    :host {
      display: block;
      box-sizing: border-box;
      padding: 16px;
      border-radius: 12px;
      background: var(--mat-sys-surface-container-lowest);
      box-shadow: var(--mat-sys-level1);
    }
    header {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    header button {
      margin-left: auto;
    }
    h2 {
      margin: 0;
      font: var(--mat-sys-title-large);
    }
    .conflicts {
      margin: 8px 0;
      padding: 10px 12px;
      border-radius: 8px;
      background: var(--planit-danger-container);
      color: var(--planit-on-danger);
    }
    .conflicts p {
      margin: 4px 0 0;
    }
    .conflicts mat-icon {
      margin-right: 4px;
      vertical-align: -2px;
    }
    .warnings {
      background: var(--planit-warning-container);
      color: var(--planit-on-warning);
    }
    h3 {
      margin: 12px 0 4px;
      font: var(--mat-sys-title-small);
    }
    section p {
      margin: 0;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      max-height: 200px;
      overflow: auto;
    }
    li {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }
    small {
      display: block;
      color: var(--planit-on-warning);
    }
    dl {
      margin: 0;
    }
    dt {
      margin-top: 12px;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-label-medium);
    }
    dd {
      margin: 2px 0 0;
    }
    footer {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 20px;
    }
  `,
})
export class FlightPanel {
  readonly flight = input.required<Flight>();
  readonly issues = input<Issue[]>([]);
  /** Null si le vol n'a pas besoin d'un autre avion. */
  readonly suggestions = input<Suggestions | null>(null);
  readonly canMove = input(false);
  /** Les listes du formulaire (avions, pilotes, aéroports) sont chargées. */
  readonly formReady = input(false);

  readonly closed = output<void>();
  readonly edit = output<Flight>();
  readonly cancelFlight = output<Flight>();
  readonly assign = output<FlightMove>();

  protected readonly conflicts = computed(() => this.issues().filter((issue) => issue.severity === 'conflict'));
  protected readonly warnings = computed(() => this.issues().filter((issue) => issue.severity === 'warning'));

  protected readonly status = computed(() => FLIGHT_STATUS[this.flight().status]);
  protected readonly cancellable = computed(() => isCancellable(this.flight()));
  protected readonly duration = computed(() =>
    flightDuration(this.flight().scheduledDeparture, this.flight().scheduledArrival),
  );
}
