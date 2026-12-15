import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { CrewRequest, CrewRequestInput, CrewRequestType, Flight, Pilot, ProblemDetail } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { describeHttpError } from '../../core/error/http-error.interceptor';
import { CREW_REQUEST_TYPE } from '../../shared/labels';

export interface RequestFormData {
  pilots: Pilot[];
  /** Vols auxquels une demande peut encore se rapporter (ni arrivés ni annulés). */
  flights: Flight[];
}

const FLIGHT_TYPES: CrewRequestType[] = ['FLIGHT_ASSIGNMENT', 'FLIGHT_WITHDRAWAL'];

/** Fenêtre « Nouvelle demande » : une absence (dates) ou une demande liée à un vol. Se ferme avec la demande créée. */
@Component({
  selector: 'app-request-form-dialog',
  imports: [ReactiveFormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>Nouvelle demande</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="fields">
        <mat-form-field>
          <mat-label>Pilote</mat-label>
          <mat-select formControlName="pilotId">
            @for (pilot of data.pilots; track pilot.id) {
              <mat-option [value]="pilot.id">{{ pilot.firstName }} {{ pilot.lastName }}</mat-option>
            }
          </mat-select>
          @if (form.controls.pilotId.invalid) {
            <mat-error>Choisissez un pilote.</mat-error>
          }
        </mat-form-field>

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
              @for (flight of data.flights; track flight.id) {
                <mat-option [value]="flight.id">
                  {{ flight.flightNumber }} · {{ flight.departureAirport.iataCode }} → {{ flight.arrivalAirport.iataCode }}
                </mat-option>
              }
            </mat-select>
            @if (form.controls.flightId.invalid) {
              <mat-error>Choisissez un vol.</mat-error>
            }
          </mat-form-field>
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
          <mat-label>Message (facultatif)</mat-label>
          <textarea matInput rows="3" maxlength="1000" formControlName="message"></textarea>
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
    pilotId: new FormControl<number | null>(null, Validators.required),
    type: new FormControl<CrewRequestType>('LEAVE', { nonNullable: true }),
    flightId: new FormControl<number | null>(null),
    startDate: new FormControl('', { nonNullable: true }),
    endDate: new FormControl('', { nonNullable: true }),
    message: new FormControl('', { nonNullable: true, validators: Validators.maxLength(1000) }),
  });

  private readonly type = toSignal(this.form.controls.type.valueChanges, { initialValue: this.form.controls.type.value });
  protected readonly isFlightRequest = computed(() => FLIGHT_TYPES.includes(this.type()));

  constructor() {
    // Les champs obligatoires dépendent du type : dates pour une absence, vol pour une demande de vol.
    this.form.controls.type.valueChanges.subscribe(() => this.updateValidators());
    this.updateValidators();
  }

  private updateValidators(): void {
    const flight = FLIGHT_TYPES.includes(this.form.controls.type.value);
    const { flightId, startDate, endDate } = this.form.controls;
    flightId.setValidators(flight ? Validators.required : []);
    startDate.setValidators(flight ? [] : Validators.required);
    endDate.setValidators(flight ? [] : Validators.required);
    [flightId, startDate, endDate].forEach((c) => c.updateValueAndValidity({ emitEvent: false }));
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const flight = FLIGHT_TYPES.includes(v.type);
    const input: CrewRequestInput = {
      pilotId: v.pilotId!,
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
