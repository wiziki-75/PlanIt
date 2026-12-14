import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Aircraft, Maintenance, MaintenanceType } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { describeHttpError } from '../../core/error/http-error.interceptor';
import { MAINTENANCE_TYPE } from '../../shared/labels';
import { endAfterStart } from './aircraft.rules';

export interface MaintenanceFormData {
  aircraft: Aircraft;
  /** REPAIR pour déclarer une panne, sinon une visite est proposée. */
  type: MaintenanceType;
}

/** Valeur d'un champ datetime-local (heure locale) : AAAA-MM-JJTHH:mm. */
function toLocalInput(date: Date): string {
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return shifted.toISOString().slice(0, 16);
}

/** Planifier une visite ou déclarer une panne. Se ferme avec la maintenance créée. */
@Component({
  selector: 'app-maintenance-form-dialog',
  imports: [ReactiveFormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>
      {{ data.type === 'REPAIR' ? 'Déclarer une panne' : 'Planifier une visite' }} · {{ data.aircraft.registration }}
    </h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="fields">
        <mat-form-field>
          <mat-label>Type</mat-label>
          <mat-select formControlName="type">
            @for (type of types; track type[0]) {
              <mat-option [value]="type[0]">{{ type[1] }}</mat-option>
            }
          </mat-select>
        </mat-form-field>

        <div class="dates">
          <mat-form-field>
            <mat-label>Début</mat-label>
            <input matInput type="datetime-local" formControlName="startAt" />
            @if (form.controls.startAt.hasError('required')) {
              <mat-error>La date de début est obligatoire.</mat-error>
            }
          </mat-form-field>
          <mat-form-field>
            <mat-label>Fin</mat-label>
            <input matInput type="datetime-local" formControlName="endAt" />
            @if (form.controls.endAt.hasError('required')) {
              <mat-error>La date de fin est obligatoire.</mat-error>
            }
          </mat-form-field>
        </div>
        @if (form.hasError('endBeforeStart')) {
          <p class="form-error" role="alert">La date de fin doit être postérieure à la date de début.</p>
        }

        <mat-form-field>
          <mat-label>Description</mat-label>
          <textarea matInput formControlName="description" rows="3" maxlength="500"></textarea>
          @if (form.controls.description.hasError('required')) {
            <mat-error>Décrivez l'intervention.</mat-error>
          }
        </mat-form-field>

        @if (error()) {
          <p class="form-error" role="alert">{{ error() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Annuler</button>
        <button mat-flat-button type="submit" [disabled]="saving()">Enregistrer</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .fields {
      display: flex;
      flex-direction: column;
      min-width: min(460px, 80vw);
      padding-top: 8px;
    }
    .dates {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }
    .dates mat-form-field {
      flex: 1 1 180px;
    }
    .form-error {
      color: var(--mat-sys-error);
      margin: 0 0 12px;
    }
  `,
})
export class MaintenanceFormDialog {
  protected readonly data = inject<MaintenanceFormData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<MaintenanceFormDialog, Maintenance>);
  private readonly api = inject(PlanitApi);

  protected readonly types = Object.entries(MAINTENANCE_TYPE) as [MaintenanceType, string][];
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = new FormGroup(
    {
      type: new FormControl<MaintenanceType>(this.data.type, { nonNullable: true }),
      startAt: new FormControl(toLocalInput(new Date()), { nonNullable: true, validators: Validators.required }),
      endAt: new FormControl('', { nonNullable: true, validators: Validators.required }),
      description: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(500)] }),
    },
    { validators: endAfterStart('startAt', 'endAt') },
  );

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.saving.set(true);
    this.error.set(null);
    this.api
      .createMaintenance({
        aircraftId: this.data.aircraft.id,
        // Le champ est en heure locale ; l'API attend de l'UTC.
        startAt: new Date(value.startAt).toISOString(),
        endAt: new Date(value.endAt).toISOString(),
        type: value.type,
        // Une panne immobilise l'avion tout de suite.
        status: value.type === 'REPAIR' ? 'IN_PROGRESS' : 'PLANNED',
        description: value.description.trim(),
      })
      .subscribe({
        next: (maintenance) => this.dialogRef.close(maintenance),
        error: (error: HttpErrorResponse) => {
          this.saving.set(false);
          this.error.set(describeHttpError(error));
        },
      });
  }
}
