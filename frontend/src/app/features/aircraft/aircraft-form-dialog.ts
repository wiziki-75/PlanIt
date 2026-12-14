import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Aircraft, AircraftRequest, AircraftType, ProblemDetail } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { describeHttpError } from '../../core/error/http-error.interceptor';

export interface AircraftFormData {
  /** Absent pour un ajout, présent pour une modification. */
  aircraft?: Aircraft;
  types: AircraftType[];
}

/** Immatriculation : lettres, chiffres et tirets (ex. F-PLA4). */
const REGISTRATION_PATTERN = /^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$/;

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Fenêtre d'ajout ou de modification d'un avion. Se ferme avec l'avion enregistré. */
@Component({
  selector: 'app-aircraft-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.aircraft ? 'Modifier ' + data.aircraft.registration : 'Ajouter un avion' }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="fields">
        <mat-form-field>
          <mat-label>Immatriculation</mat-label>
          <input matInput formControlName="registration" placeholder="F-PLA4" maxlength="10" />
          @if (form.controls.registration.hasError('duplicate')) {
            <mat-error>Cette immatriculation est déjà utilisée par un autre avion.</mat-error>
          } @else if (form.controls.registration.hasError('required')) {
            <mat-error>L'immatriculation est obligatoire.</mat-error>
          } @else if (form.controls.registration.hasError('pattern')) {
            <mat-error>Lettres, chiffres et tirets uniquement (ex. F-PLA4).</mat-error>
          }
        </mat-form-field>

        <mat-form-field>
          <mat-label>Type d'avion</mat-label>
          <mat-select formControlName="aircraftTypeId">
            @for (type of data.types; track type.id) {
              <mat-option [value]="type.id">
                {{ type.manufacturer }} {{ type.name }} · {{ type.seatCount }} places
              </mat-option>
            }
          </mat-select>
          @if (form.controls.aircraftTypeId.hasError('required')) {
            <mat-error>Choisissez un type d'avion.</mat-error>
          }
        </mat-form-field>

        <mat-form-field>
          <mat-label>Mise en service</mat-label>
          <input matInput type="date" formControlName="inServiceDate" [max]="maxDate" />
          @if (form.controls.inServiceDate.hasError('required')) {
            <mat-error>La date de mise en service est obligatoire.</mat-error>
          }
        </mat-form-field>

        <mat-form-field>
          <mat-label>Heures de vol</mat-label>
          <input matInput type="number" min="0" step="0.1" formControlName="flightHours" />
          @if (form.controls.flightHours.hasError('min')) {
            <mat-error>Les heures de vol ne peuvent pas être négatives.</mat-error>
          } @else if (form.controls.flightHours.hasError('required')) {
            <mat-error>Les heures de vol sont obligatoires.</mat-error>
          }
        </mat-form-field>

        @if (error()) {
          <p class="form-error" role="alert">{{ error() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Annuler</button>
        <button mat-flat-button type="submit" [disabled]="saving()">
          {{ saving() ? 'Enregistrement…' : 'Enregistrer' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .fields {
      display: flex;
      flex-direction: column;
      min-width: min(420px, 80vw);
      padding-top: 8px;
    }
    .form-error {
      color: var(--mat-sys-error);
      margin: 0;
    }
  `,
})
export class AircraftFormDialog {
  protected readonly data = inject<AircraftFormData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<AircraftFormDialog, Aircraft>);
  private readonly api = inject(PlanitApi);

  protected readonly maxDate = today();
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = new FormGroup({
    registration: new FormControl(this.data.aircraft?.registration ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(10), Validators.pattern(REGISTRATION_PATTERN)],
    }),
    aircraftTypeId: new FormControl<number | null>(this.data.aircraft?.aircraftType.id ?? null, Validators.required),
    inServiceDate: new FormControl(this.data.aircraft?.inServiceDate ?? today(), {
      nonNullable: true,
      validators: Validators.required,
    }),
    flightHours: new FormControl<number | null>(this.data.aircraft?.flightHours ?? 0, [
      Validators.required,
      Validators.min(0),
    ]),
  });

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const request: AircraftRequest = {
      registration: value.registration.trim().toUpperCase(),
      aircraftTypeId: value.aircraftTypeId!,
      inServiceDate: value.inServiceDate,
      flightHours: value.flightHours!,
      // La disponibilité ne se modifie pas ici : on garde l'état actif de l'avion.
      active: this.data.aircraft?.active ?? true,
    };
    this.saving.set(true);
    this.error.set(null);
    const call = this.data.aircraft
      ? this.api.updateAircraft(this.data.aircraft.id, request, { form: true })
      : this.api.createAircraft(request);
    call.subscribe({
      next: (aircraft) => this.dialogRef.close(aircraft),
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        if (error.status === 409) {
          const registration = this.form.controls.registration;
          registration.setErrors({ duplicate: true });
          registration.markAsTouched();
        } else {
          const problem = error.error as ProblemDetail | null;
          const fieldErrors = problem?.errors ? Object.values(problem.errors).join(' ') : '';
          this.error.set(fieldErrors || describeHttpError(error));
        }
      },
    });
  }
}
