import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { CrewRequest, CrewRequestInput, CrewRequestType, Flight, OpenFlight, ProblemDetail } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { describeHttpError } from '../../core/error/http-error.interceptor';
import { AirportTimePipe } from '../../shared/airport-time.pipe';
import { CREW_REQUEST_TYPE } from '../../shared/labels';

export interface RequestFormData {
  /** Le pilote connecté : il ne peut faire une demande que pour lui-même. */
  pilotId: number;
  /** Ses vols ni arrivés ni annulés : ceux dont il peut demander le retrait ou signaler un problème. */
  flights: Flight[];
  /** Vols à l'équipage incomplet où il peut prendre une place : ceux qu'il peut demander. */
  openFlights: OpenFlight[];
}

const FLIGHT_TYPES: CrewRequestType[] = ['FLIGHT_ASSIGNMENT', 'FLIGHT_WITHDRAWAL', 'FLIGHT_ISSUE'];

/** Fenêtre « Nouvelle demande » : une absence (dates) ou une demande liée à un vol. Se ferme avec la demande créée. */
@Component({
  selector: 'app-request-form-dialog',
  imports: [AirportTimePipe, ReactiveFormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>Nouvelle demande</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="fields">
        <mat-form-field>
          <mat-label>Type de demande</mat-label>
          <mat-select formControlName="type">
            @for (type of types; track type[0]) {
              <mat-option [value]="type[0]">{{ type[1] }}</mat-option>
            }
          </mat-select>
        </mat-form-field>

        @if (isFlightRequest()) {
          <mat-form-field>
            <mat-label>Vol</mat-label>
            <mat-select formControlName="flightId">
              @for (flight of flightChoices(); track flight.id) {
                <mat-option [value]="flight.id">
                  {{ flight.flightNumber }} · {{ flight.departureAirport.iataCode }} → {{ flight.arrivalAirport.iataCode }} ·
                  {{ flight.scheduledDeparture | airportTime: flight.departureAirport.timezone }}
                  @if (flight.seats) {
                    <span class="muted"> · {{ flight.seats }}</span>
                  }
                </mat-option>
              }
            </mat-select>
            @if (form.controls.flightId.invalid) {
              <mat-error>Choisissez un vol.</mat-error>
            }
          </mat-form-field>
          @if (!flightChoices().length) {
            <p class="muted">
              {{ type() === 'FLIGHT_ASSIGNMENT' ? "Aucun vol n'a de place libre pour vous en ce moment." : "Vous n'avez aucun vol à venir." }}
            </p>
          }
        } @else {
          <div class="row">
            <mat-form-field>
              <mat-label>Du</mat-label>
              <input matInput type="date" formControlName="startDate" />
              @if (form.controls.startDate.invalid) {
                <mat-error>Date de début obligatoire.</mat-error>
              }
            </mat-form-field>
            <mat-form-field>
              <mat-label>Au</mat-label>
              <input matInput type="date" formControlName="endDate" [min]="form.controls.startDate.value" />
              @if (form.controls.endDate.invalid) {
                <mat-error>Date de fin obligatoire.</mat-error>
              }
            </mat-form-field>
          </div>
        }

        <mat-form-field>
          <mat-label>{{ type() === 'FLIGHT_ISSUE' ? 'Description du problème' : 'Message (facultatif)' }}</mat-label>
          <textarea matInput rows="3" maxlength="1000" formControlName="message"></textarea>
          @if (form.controls.message.invalid) {
            <mat-error>Décrivez le problème.</mat-error>
          }
        </mat-form-field>

        @if (error()) {
          <p class="form-error" role="alert">{{ error() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Annuler</button>
        <button mat-flat-button type="submit" [disabled]="saving()">
          {{ saving() ? 'Envoi…' : 'Envoyer la demande' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .fields {
      display: flex;
      flex-direction: column;
      min-width: min(520px, 80vw);
      padding-top: 8px;
    }
    .row {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }
    .row mat-form-field {
      flex: 1 1 200px;
    }
    .muted {
      color: var(--mat-sys-on-surface-variant);
    }
    .form-error {
      color: var(--mat-sys-error);
      margin: 0;
    }
  `,
})
export class RequestFormDialog {
  protected readonly data = inject<RequestFormData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<RequestFormDialog, CrewRequest>);
  private readonly api = inject(PlanitApi);

  protected readonly types = Object.entries(CREW_REQUEST_TYPE) as [CrewRequestType, string][];
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = new FormGroup({
    type: new FormControl<CrewRequestType>('LEAVE', { nonNullable: true }),
    flightId: new FormControl<number | null>(null),
    startDate: new FormControl('', { nonNullable: true }),
    endDate: new FormControl('', { nonNullable: true }),
    message: new FormControl('', { nonNullable: true, validators: Validators.maxLength(1000) }),
  });

  protected readonly type = toSignal(this.form.controls.type.valueChanges, { initialValue: this.form.controls.type.value });
  protected readonly isFlightRequest = computed(() => FLIGHT_TYPES.includes(this.type()));

  /** Demande de vol : les vols ouverts, avec les places libres ; retrait ou problème : ses propres vols. */
  protected readonly flightChoices = computed(() =>
    this.type() === 'FLIGHT_ASSIGNMENT'
      ? this.data.openFlights.map((f) => ({ ...f, seats: openSeatsLabel(f) }))
      : this.data.flights.map((f) => ({ ...f, seats: '' })),
  );

  constructor() {
    // Les champs obligatoires dépendent du type : dates pour une absence, vol pour une demande de vol,
    // et un message pour un problème sur un vol.
    // Les vols proposés aussi : le vol choisi pour un type n'a pas de sens pour l'autre.
    this.form.controls.type.valueChanges.subscribe(() => {
      this.form.controls.flightId.setValue(null);
      this.updateValidators();
    });
    this.updateValidators();
  }

  private updateValidators(): void {
    const flight = FLIGHT_TYPES.includes(this.form.controls.type.value);
    const issue = this.form.controls.type.value === 'FLIGHT_ISSUE';
    const { flightId, startDate, endDate, message } = this.form.controls;
    flightId.setValidators(flight ? Validators.required : []);
    startDate.setValidators(flight ? [] : Validators.required);
    endDate.setValidators(flight ? [] : Validators.required);
    message.setValidators(issue ? [Validators.maxLength(1000), notBlank] : Validators.maxLength(1000));
    [flightId, startDate, endDate, message].forEach((c) => c.updateValueAndValidity({ emitEvent: false }));
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const flight = FLIGHT_TYPES.includes(v.type);
    const input: CrewRequestInput = {
      pilotId: this.data.pilotId,
      type: v.type,
      flightId: flight ? v.flightId : null,
      startDate: flight ? null : v.startDate,
      endDate: flight ? null : v.endDate,
      message: v.message.trim() || null,
    };
    this.saving.set(true);
    this.error.set(null);
    this.api.createCrewRequest(input).subscribe({
      next: (request) => this.dialogRef.close(request),
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        const problem = error.error as ProblemDetail | null;
        const fieldErrors = problem?.errors ? Object.values(problem.errors).join(' ') : '';
        this.error.set(fieldErrors || describeHttpError(error));
      },
    });
  }
}

/** Obligatoire et pas seulement des espaces (l'API refuse un message vide). */
function notBlank(control: AbstractControl<string>): ValidationErrors | null {
  return control.value?.trim() ? null : { required: true };
}

/** Ex. « place de copilote libre », « places de commandant et de copilote libres ». */
export function openSeatsLabel(flight: Pick<OpenFlight, 'openSeats'>): string {
  const seats = flight.openSeats.map((rank) => (rank === 'CAPTAIN' ? 'commandant' : 'copilote'));
  if (!seats.length) return '';
  return seats.length === 1 ? `place de ${seats[0]} libre` : `places de ${seats.join(' et de ')} libres`;
}
