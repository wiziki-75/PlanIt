import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Aircraft, Airport, Flight, FlightRequest, Pilot, ProblemDetail } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { describeHttpError } from '../../core/error/http-error.interceptor';
import { load } from '../../shared/load';
import { formatInZone, fromLocalInput, toLocalInput } from '../../shared/zoned-time';
import {
  aircraftConflicts,
  Conflict,
  ConflictTarget,
  CrewRole,
  flightConflicts,
  FlightDraft,
  flightDuration,
  isValidSlot,
  pilotConflicts,
  PlanningContext,
} from './flight.rules';

export interface FlightFormData {
  /** Absent pour une création, présent pour une modification. */
  flight?: Flight;
  aircraft: Aircraft[];
  pilots: Pilot[];
  airports: Airport[];
}

/** Numéro de vol, comme l'API : 2 ou 3 caractères, 1 à 4 chiffres, une lettre facultative (ex. PL101). */
const FLIGHT_NUMBER_PATTERN = /^[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]?$/;

/** Marge pour trouver les vols qui chevauchent le créneau : un vol parti la veille peut encore être en l'air. */
const LOOKBACK_MS = 24 * 60 * 60 * 1000;

/** Choix proposé dans une liste (avion ou pilote), avec ses conflits sur le créneau. */
interface Choice<T> {
  value: T;
  conflicts: Conflict[];
}

/**
 * Création ou modification d'un vol, avec affectation facultative de l'avion et de l'équipage.
 * Les horaires se saisissent à l'heure locale de chaque aéroport et partent en UTC.
 * Les conflits sont affichés au fil de la saisie (règles de flight.rules.ts) ; l'API les revérifie.
 * Se ferme avec le vol enregistré.
 */
@Component({
  selector: 'app-flight-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.flight ? 'Modifier le vol ' + data.flight.flightNumber : 'Nouveau vol' }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="fields">
        <mat-form-field>
          <mat-label>Numéro de vol</mat-label>
          <input matInput formControlName="flightNumber" placeholder="PL101" maxlength="8" (blur)="normalizeNumber()" />
          <mat-hint>Se répète chaque jour : unique avec l'heure de départ.</mat-hint>
          @if (form.controls.flightNumber.hasError('required')) {
            <mat-error>Le numéro de vol est obligatoire.</mat-error>
          } @else if (form.controls.flightNumber.hasError('pattern')) {
            <mat-error>Format attendu : PL101 (lettres ou chiffres, puis 1 à 4 chiffres).</mat-error>
          }
        </mat-form-field>

        <h3>Trajet</h3>
        <div class="row">
          <mat-form-field>
            <mat-label>Départ</mat-label>
            <mat-select formControlName="departureAirportId">
              @for (airport of data.airports; track airport.id) {
                <mat-option [value]="airport.id">{{ airport.iataCode }} · {{ airport.city }}</mat-option>
              }
            </mat-select>
            @if (form.controls.departureAirportId.hasError('required')) {
              <mat-error>Choisissez l'aéroport de départ.</mat-error>
            }
          </mat-form-field>
          <mat-form-field>
            <mat-label>Arrivée</mat-label>
            <mat-select formControlName="arrivalAirportId">
              @for (airport of data.airports; track airport.id) {
                <mat-option [value]="airport.id">{{ airport.iataCode }} · {{ airport.city }}</mat-option>
              }
            </mat-select>
            @if (form.controls.arrivalAirportId.hasError('required')) {
              <mat-error>Choisissez l'aéroport d'arrivée.</mat-error>
            }
          </mat-form-field>
        </div>

        <div class="row">
          <mat-form-field>
            <mat-label>Départ prévu (heure locale)</mat-label>
            <input matInput type="datetime-local" formControlName="departureLocal" />
            <mat-hint>{{ zoneHint('departure') }}</mat-hint>
            @if (form.controls.departureLocal.hasError('required')) {
              <mat-error>L'heure de départ est obligatoire.</mat-error>
            }
          </mat-form-field>
          <mat-form-field>
            <mat-label>Arrivée prévue (heure locale)</mat-label>
            <input matInput type="datetime-local" formControlName="arrivalLocal" />
            <mat-hint>{{ zoneHint('arrival') }}</mat-hint>
            @if (form.controls.arrivalLocal.hasError('required')) {
              <mat-error>L'heure d'arrivée est obligatoire.</mat-error>
            }
          </mat-form-field>
        </div>
        @if (duration(); as d) {
          <p class="muted">Durée du vol : {{ d }}</p>
        }
        @for (conflict of conflictsFor('schedule'); track conflict.code) {
          <p class="conflict" role="alert"><mat-icon inline>error</mat-icon>{{ conflict.message }}</p>
        }

        <h3>Affectation <span class="muted">(facultative)</span></h3>
        @if (context.isLoading()) {
          <p class="muted">Vérification des disponibilités…</p>
        } @else if (context.error() || maintenances.failed() || absences.failed()) {
          <p class="conflict">
            <mat-icon inline>warning</mat-icon>Les disponibilités n'ont pas pu être vérifiées : le serveur les contrôlera à
            l'enregistrement.
          </p>
        }

        <mat-form-field>
          <mat-label>Avion</mat-label>
          <mat-select formControlName="aircraftId">
            <mat-option [value]="null">Non affecté</mat-option>
            @for (choice of aircraftChoices(); track choice.value.id) {
              <mat-option [value]="choice.value.id">
                {{ choice.value.registration }} · {{ choice.value.model }} · {{ choice.value.seatCapacity }} places
                @if (choice.conflicts.length) {
                  <span class="unavailable"> · {{ choice.conflicts[0].message }}</span>
                }
              </mat-option>
            }
          </mat-select>
        </mat-form-field>
        @for (conflict of conflictsFor('aircraft'); track conflict.code) {
          <p class="conflict" role="alert"><mat-icon inline>error</mat-icon>{{ conflict.message }}</p>
        }

        <div class="row">
          <div class="column">
            <mat-form-field>
              <mat-label>Commandant de bord</mat-label>
              <mat-select formControlName="captainId">
                <mat-option [value]="null">Non affecté</mat-option>
                @for (choice of captainChoices(); track choice.value.id) {
                  <mat-option [value]="choice.value.id">
                    {{ choice.value.firstName }} {{ choice.value.lastName }}
                    @if (choice.conflicts.length) {
                      <span class="unavailable"> · {{ choice.conflicts[0].message }}</span>
                    }
                  </mat-option>
                }
              </mat-select>
            </mat-form-field>
            @for (conflict of conflictsFor('captain'); track conflict.code) {
              <p class="conflict" role="alert"><mat-icon inline>error</mat-icon>{{ conflict.message }}</p>
            }
          </div>
          <div class="column">
            <mat-form-field>
              <mat-label>Copilote</mat-label>
              <mat-select formControlName="firstOfficerId">
                <mat-option [value]="null">Non affecté</mat-option>
                @for (choice of firstOfficerChoices(); track choice.value.id) {
                  <mat-option [value]="choice.value.id">
                    {{ choice.value.firstName }} {{ choice.value.lastName }}
                    @if (choice.conflicts.length) {
                      <span class="unavailable"> · {{ choice.conflicts[0].message }}</span>
                    }
                  </mat-option>
                }
              </mat-select>
            </mat-form-field>
            @for (conflict of conflictsFor('firstOfficer'); track conflict.code) {
              <p class="conflict" role="alert"><mat-icon inline>error</mat-icon>{{ conflict.message }}</p>
            }
          </div>
        </div>

        @if (error()) {
          <p class="form-error" role="alert">{{ error() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Annuler</button>
        <button mat-flat-button type="submit" [disabled]="saving() || conflicts().length > 0">
          {{ saving() ? 'Enregistrement…' : 'Enregistrer' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .fields {
      display: flex;
      flex-direction: column;
      min-width: min(640px, 85vw);
      padding-top: 8px;
    }
    h3 {
      margin: 16px 0 8px;
      font: var(--mat-sys-title-small);
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .row > *,
    .column {
      flex: 1 1 240px;
      display: flex;
      flex-direction: column;
    }
    .muted,
    .unavailable {
      color: var(--mat-sys-on-surface-variant);
    }
    .conflict,
    .form-error {
      color: var(--mat-sys-error);
      margin: 0 0 8px;
      display: flex;
      gap: 4px;
      align-items: center;
    }
  `,
})
export class FlightFormDialog {
  protected readonly data = inject<FlightFormData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<FlightFormDialog, Flight>);
  private readonly api = inject(PlanitApi);

  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly flight = this.data.flight;

  protected readonly form = new FormGroup({
    flightNumber: new FormControl(this.flight?.flightNumber ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(FLIGHT_NUMBER_PATTERN)],
    }),
    departureAirportId: new FormControl<number | null>(this.flight?.departureAirport.id ?? null, Validators.required),
    arrivalAirportId: new FormControl<number | null>(this.flight?.arrivalAirport.id ?? null, Validators.required),
    departureLocal: new FormControl(
      this.flight ? toLocalInput(this.flight.scheduledDeparture, this.flight.departureAirport.timezone) : '',
      { nonNullable: true, validators: Validators.required },
    ),
    arrivalLocal: new FormControl(
      this.flight ? toLocalInput(this.flight.scheduledArrival, this.flight.arrivalAirport.timezone) : '',
      { nonNullable: true, validators: Validators.required },
    ),
    aircraftId: new FormControl<number | null>(this.flight?.aircraft?.id ?? null),
    captainId: new FormControl<number | null>(this.flight?.captain?.id ?? null),
    firstOfficerId: new FormControl<number | null>(this.flight?.firstOfficer?.id ?? null),
  });

  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  /** Vol tel que saisi, au format des règles (instants UTC calculés dans le fuseau de chaque aéroport). */
  protected readonly draft = computed<FlightDraft>(() => {
    const v = this.value();
    const departureAirport = this.data.airports.find((a) => a.id === v.departureAirportId) ?? null;
    const arrivalAirport = this.data.airports.find((a) => a.id === v.arrivalAirportId) ?? null;
    return {
      id: this.flight?.id ?? null,
      flightNumber: v.flightNumber?.trim().toUpperCase(),
      departureAirport,
      arrivalAirport,
      scheduledDeparture: fromLocalInput(v.departureLocal, departureAirport?.timezone ?? 'UTC') ?? '',
      scheduledArrival: fromLocalInput(v.arrivalLocal, arrivalAirport?.timezone ?? 'UTC') ?? '',
      aircraft: this.data.aircraft.find((a) => a.id === v.aircraftId) ?? null,
      captain: this.data.pilots.find((p) => p.id === v.captainId) ?? null,
      firstOfficer: this.data.pilots.find((p) => p.id === v.firstOfficerId) ?? null,
      status: this.flight?.status,
    };
  });

  /** Période à charger autour du créneau. Ne change que si les horaires changent (pas à chaque saisie). */
  private readonly window = computed(
    () => {
      const draft = this.draft();
      if (!isValidSlot(draft)) return undefined;
      const from = new Date(Date.parse(draft.scheduledDeparture) - LOOKBACK_MS).toISOString();
      return { from, to: draft.scheduledArrival };
    },
    { equal: (a, b) => a?.from === b?.from && a?.to === b?.to },
  );

  /** Vols proches du créneau, rechargés quand les horaires changent. */
  protected readonly context = rxResource({
    params: () => this.window(),
    stream: ({ params }) => this.api.flights(params),
  });
  protected readonly maintenances = load(this.api.maintenances());
  protected readonly absences = load(this.api.crewRequests({ status: 'APPROVED' }));

  private readonly planning = computed<PlanningContext>(() => ({
    flights: this.context.hasValue() ? this.context.value() : [],
    maintenances: this.maintenances.data() ?? [],
    crewRequests: this.absences.data() ?? [],
  }));

  protected readonly conflicts = computed(() => flightConflicts(this.draft(), this.planning()));

  /** Avions proposés : ceux de la flotte, plus l'avion déjà affecté s'il a été désactivé depuis. */
  protected readonly aircraftChoices = computed<Choice<Aircraft>[]>(() => {
    const draft = this.draft();
    const checkable = isValidSlot(draft) && draft.status !== 'CANCELLED';
    return this.data.aircraft
      .filter((a) => a.active || a.id === this.flight?.aircraft?.id)
      .map((a) => ({ value: a, conflicts: checkable ? aircraftConflicts(a, draft, this.planning(), draft.id) : [] }));
  });

  /** Commandants proposés : les pilotes actifs ayant le grade (plus celui déjà affecté). */
  protected readonly captainChoices = computed(() =>
    this.pilotChoices('captain', (p) => p.rank === 'CAPTAIN' || p.id === this.flight?.captain?.id),
  );

  /** Copilotes proposés : tous les pilotes actifs (un commandant peut voler en copilote). */
  protected readonly firstOfficerChoices = computed(() => this.pilotChoices('firstOfficer', () => true));

  protected readonly duration = computed(() => {
    const draft = this.draft();
    return flightDuration(draft.scheduledDeparture, draft.scheduledArrival);
  });

  protected conflictsFor(target: ConflictTarget): Conflict[] {
    return this.conflicts().filter((c) => c.target === target);
  }

  /** Sous un champ horaire : fuseau de l'aéroport et heure UTC équivalente. */
  protected zoneHint(side: 'departure' | 'arrival'): string {
    const draft = this.draft();
    const airport = side === 'departure' ? draft.departureAirport : draft.arrivalAirport;
    const instant = side === 'departure' ? draft.scheduledDeparture : draft.scheduledArrival;
    if (!airport) return "Choisissez d'abord l'aéroport.";
    const offset = formatInZone(instant || new Date(), airport.timezone, 'offset');
    return instant
      ? `Heure de ${airport.iataCode} (${offset}) · ${formatInZone(instant, 'UTC', 'time')} UTC`
      : `Heure de ${airport.iataCode} (${offset})`;
  }

  protected normalizeNumber(): void {
    const control = this.form.controls.flightNumber;
    control.setValue(control.value.trim().toUpperCase());
  }

  protected save(): void {
    this.normalizeNumber();
    const draft = this.draft();
    if (this.form.invalid || !draft.scheduledDeparture || !draft.scheduledArrival) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.conflicts().length) return;

    const value = this.form.getRawValue();
    const request: FlightRequest = {
      flightNumber: draft.flightNumber!,
      departureAirportId: value.departureAirportId!,
      arrivalAirportId: value.arrivalAirportId!,
      scheduledDeparture: draft.scheduledDeparture,
      scheduledArrival: draft.scheduledArrival,
      aircraftId: value.aircraftId,
      captainId: value.captainId,
      firstOfficerId: value.firstOfficerId,
      // Le statut et le retard se changent ailleurs : on garde ceux du vol modifié.
      status: this.flight?.status ?? 'SCHEDULED',
      delayMinutes: this.flight?.delayMinutes ?? 0,
    };
    this.saving.set(true);
    this.error.set(null);
    const call = this.flight ? this.api.updateFlight(this.flight.id, request) : this.api.createFlight(request);
    call.subscribe({
      next: (flight) => this.dialogRef.close(flight),
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        const problem = error.error as ProblemDetail | null;
        const fieldErrors = problem?.errors ? Object.values(problem.errors).join(' ') : '';
        // L'API ne renvoie que le premier conflit, en anglais : on l'affiche tel quel en dernier recours.
        this.error.set(`Enregistrement refusé par le serveur : ${fieldErrors || describeHttpError(error)}`);
      },
    });
  }

  private pilotChoices(role: CrewRole, eligible: (pilot: Pilot) => boolean): Choice<Pilot>[] {
    const draft = this.draft();
    const assigned = role === 'captain' ? this.flight?.captain?.id : this.flight?.firstOfficer?.id;
    const checkable = isValidSlot(draft) && draft.status !== 'CANCELLED';
    return this.data.pilots
      .filter((p) => (p.active && eligible(p)) || p.id === assigned)
      .map((p) => ({
        value: p,
        conflicts: checkable ? pilotConflicts(p, role, draft, draft.aircraft, this.planning(), draft.id) : [],
      }));
  }
}
