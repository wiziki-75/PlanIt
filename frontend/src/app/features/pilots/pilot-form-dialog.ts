import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { AircraftType, Pilot, PilotRank, PilotRequest, ProblemDetail } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { describeHttpError } from '../../core/error/http-error.interceptor';
import { PILOT_RANK } from '../../shared/labels';

export interface PilotFormData {
  /** Absent pour un ajout, présent pour une modification. */
  pilot?: Pilot;
  types: AircraftType[];
}

/** Lettres (accents compris), espaces, traits d'union et apostrophes. */
const NAME_PATTERN = /^\p{L}[\p{L} '’-]*$/u;

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Fenêtre d'ajout ou de modification d'un pilote. Se ferme avec le pilote enregistré. */
@Component({
  selector: 'app-pilot-form-dialog',
  imports: [ReactiveFormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>
      {{ data.pilot ? 'Modifier ' + data.pilot.firstName + ' ' + data.pilot.lastName : 'Ajouter un pilote' }}
    </h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="fields">
        @if (!data.pilot) {
          <div class="row">
            <mat-form-field>
              <mat-label>Prénom</mat-label>
              <input matInput formControlName="firstName" maxlength="100" />
              @if (form.controls.firstName.invalid) {
                <mat-error>Prénom obligatoire (lettres, espaces, tirets).</mat-error>
              }
            </mat-form-field>
            <mat-form-field>
              <mat-label>Nom</mat-label>
              <input matInput formControlName="lastName" maxlength="100" />
              @if (form.controls.lastName.invalid) {
                <mat-error>Nom obligatoire (lettres, espaces, tirets).</mat-error>
              }
            </mat-form-field>
          </div>
          <mat-form-field>
            <mat-label>E-mail</mat-label>
            <input matInput type="email" formControlName="email" maxlength="150" />
            @if (form.controls.email.hasError('duplicate')) {
              <mat-error>Cette adresse e-mail est déjà utilisée par un autre compte.</mat-error>
            } @else if (form.controls.email.invalid) {
              <mat-error>Saisissez une adresse e-mail valide.</mat-error>
            }
            <mat-hint>Le compte de connexion (Keycloak) est créé séparément.</mat-hint>
          </mat-form-field>
        }

        <mat-form-field>
          <mat-label>Numéro de licence</mat-label>
          <input matInput formControlName="licenseNumber" placeholder="FR-ATPL-0008" maxlength="20" />
          @if (form.controls.licenseNumber.hasError('duplicate')) {
            <mat-error>Ce numéro de licence est déjà utilisé par un autre pilote.</mat-error>
          } @else if (form.controls.licenseNumber.invalid) {
            <mat-error>Le numéro de licence est obligatoire.</mat-error>
          }
        </mat-form-field>

        <div class="row">
          <mat-form-field>
            <mat-label>Fonction</mat-label>
            <mat-select formControlName="rank">
              @for (rank of ranks; track rank[0]) {
                <mat-option [value]="rank[0]">{{ rank[1] }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Date de naissance</mat-label>
            <input matInput type="date" formControlName="birthDate" [max]="maxBirth" />
            @if (form.controls.birthDate.invalid) {
              <mat-error>Date de naissance obligatoire, dans le passé.</mat-error>
            }
          </mat-form-field>
        </div>

        <div class="row">
          <mat-form-field>
            <mat-label>Fin de validité médicale</mat-label>
            <input matInput type="date" formControlName="medicalExpiryDate" />
            @if (form.controls.medicalExpiryDate.invalid) {
              <mat-error>La validité de la visite médicale est obligatoire.</mat-error>
            }
          </mat-form-field>
          <mat-form-field>
            <mat-label>Heures de vol</mat-label>
            <input matInput type="number" min="0" step="0.1" formControlName="flightHours" />
            @if (form.controls.flightHours.invalid) {
              <mat-error>Heures de vol obligatoires (0 ou plus).</mat-error>
            }
          </mat-form-field>
        </div>

        <mat-form-field>
          <mat-label>Qualifications</mat-label>
          <mat-select formControlName="qualificationIds" multiple>
            @for (type of data.types; track type.id) {
              <mat-option [value]="type.id">{{ type.manufacturer }} {{ type.name }}</mat-option>
            }
          </mat-select>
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
export class PilotFormDialog {
  protected readonly data = inject<PilotFormData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<PilotFormDialog, Pilot>);
  private readonly api = inject(PlanitApi);

  protected readonly ranks = Object.entries(PILOT_RANK) as [PilotRank, string][];
  protected readonly maxBirth = today();
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly nameValidators = this.data.pilot
    ? []
    : [Validators.required, Validators.maxLength(100), Validators.pattern(NAME_PATTERN)];

  protected readonly form = new FormGroup({
    firstName: new FormControl('', { nonNullable: true, validators: this.nameValidators }),
    lastName: new FormControl('', { nonNullable: true, validators: this.nameValidators }),
    email: new FormControl('', {
      nonNullable: true,
      validators: this.data.pilot ? [] : [Validators.required, Validators.email, Validators.maxLength(150)],
    }),
    licenseNumber: new FormControl(this.data.pilot?.licenseNumber ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(20)],
    }),
    rank: new FormControl<PilotRank>(this.data.pilot?.rank ?? 'FIRST_OFFICER', { nonNullable: true }),
    birthDate: new FormControl(this.data.pilot?.birthDate ?? '', {
      nonNullable: true,
      validators: [Validators.required, (c) => (c.value && c.value >= today() ? { past: true } : null)],
    }),
    medicalExpiryDate: new FormControl(this.data.pilot?.medicalExpiryDate ?? '', {
      nonNullable: true,
      validators: Validators.required,
    }),
    flightHours: new FormControl<number | null>(this.data.pilot?.flightHours ?? 0, [
      Validators.required,
      Validators.min(0),
    ]),
    qualificationIds: new FormControl<number[]>(this.data.pilot?.qualifications.map((q) => q.id) ?? [], {
      nonNullable: true,
    }),
  });

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const request: PilotRequest = {
      ...(this.data.pilot ? {} : { firstName: v.firstName.trim(), lastName: v.lastName.trim(), email: v.email.trim() }),
      licenseNumber: v.licenseNumber.trim().toUpperCase(),
      birthDate: v.birthDate,
      rank: v.rank,
      medicalExpiryDate: v.medicalExpiryDate,
      flightHours: v.flightHours!,
      qualificationIds: v.qualificationIds,
    };
    this.saving.set(true);
    this.error.set(null);
    const call = this.data.pilot
      ? this.api.updatePilot(this.data.pilot.id, request)
      : this.api.createPilot(request);
    call.subscribe({
      next: (pilot) => this.dialogRef.close(pilot),
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        const problem = error.error as ProblemDetail | null;
        if (error.status === 409) {
          // L'API dit quelle valeur est déjà prise (« ... email ... » ou « ... license number ... »).
          const field = /email/i.test(problem?.detail ?? '') ? 'email' : 'licenseNumber';
          this.form.controls[field].setErrors({ duplicate: true });
          this.form.controls[field].markAsTouched();
        } else {
          const fieldErrors = problem?.errors ? Object.values(problem.errors).join(' ') : '';
          this.error.set(fieldErrors || describeHttpError(error));
        }
      },
    });
  }
}
