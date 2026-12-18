import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Airport, AirportRequest, ProblemDetail } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { describeHttpError } from '../../core/error/http-error.interceptor';

/** Fuseaux IANA connus du navigateur, proposés dans l'autocomplétion. */
const TIMEZONES: readonly string[] = Intl.supportedValuesOf?.('timeZone') ?? [];

/** Fuseau IANA reconnu par le navigateur (le backend le vérifie aussi). */
export function timezoneValidator(control: AbstractControl<string>): ValidationErrors | null {
  const value = control.value?.trim();
  if (!value) return null;
  try {
    new Intl.DateTimeFormat('fr-FR', { timeZone: value });
    return null;
  } catch {
    return { timezone: true };
  }
}

/** Latitude et longitude se renseignent ensemble : sans les deux, l'aéroport n'apparaît pas sur la carte. */
function coordinatesValidator(group: AbstractControl): ValidationErrors | null {
  const { latitude, longitude } = group.value as {
    latitude: number | null;
    longitude: number | null;
  };
  return (latitude == null) !== (longitude == null) ? { coordinates: true } : null;
}

/** Fenêtre d'ajout d'un aéroport. Se ferme avec l'aéroport enregistré. */
@Component({
  selector: 'app-airport-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatAutocompleteModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  template: `
    <h2 mat-dialog-title>Ajouter un aéroport</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="fields">
        <mat-form-field>
          <mat-label>Code IATA</mat-label>
          <input matInput formControlName="iataCode" placeholder="BOD" maxlength="3" class="iata" />
          @if (form.controls.iataCode.hasError('duplicate')) {
            <mat-error>Un aéroport utilise déjà ce code.</mat-error>
          } @else if (form.controls.iataCode.hasError('required')) {
            <mat-error>Le code IATA est obligatoire.</mat-error>
          } @else if (form.controls.iataCode.hasError('pattern')) {
            <mat-error>3 lettres (ex. BOD).</mat-error>
          }
        </mat-form-field>

        <mat-form-field>
          <mat-label>Nom</mat-label>
          <input
            matInput
            formControlName="name"
            placeholder="Aéroport de Bordeaux-Mérignac"
            maxlength="150"
          />
          @if (form.controls.name.hasError('required')) {
            <mat-error>Le nom est obligatoire.</mat-error>
          }
        </mat-form-field>

        <div class="row">
          <mat-form-field>
            <mat-label>Ville</mat-label>
            <input matInput formControlName="city" placeholder="Bordeaux" maxlength="100" />
            @if (form.controls.city.hasError('required')) {
              <mat-error>La ville est obligatoire.</mat-error>
            }
          </mat-form-field>
          <mat-form-field>
            <mat-label>Pays</mat-label>
            <input matInput formControlName="country" placeholder="France" maxlength="100" />
            @if (form.controls.country.hasError('required')) {
              <mat-error>Le pays est obligatoire.</mat-error>
            }
          </mat-form-field>
        </div>

        <mat-form-field>
          <mat-label>Fuseau horaire</mat-label>
          <input
            matInput
            formControlName="timezone"
            placeholder="Europe/Paris"
            [matAutocomplete]="zones"
          />
          <mat-autocomplete #zones="matAutocomplete">
            @for (zone of zoneOptions(); track zone) {
              <mat-option [value]="zone">{{ zone }}</mat-option>
            }
          </mat-autocomplete>
          <mat-hint>Les horaires des vols s'affichent dans ce fuseau.</mat-hint>
          @if (form.controls.timezone.hasError('required')) {
            <mat-error>Le fuseau horaire est obligatoire.</mat-error>
          } @else if (form.controls.timezone.hasError('timezone')) {
            <mat-error>Fuseau inconnu (ex. Europe/Paris).</mat-error>
          }
        </mat-form-field>

        <div class="row">
          <mat-form-field>
            <mat-label>Latitude</mat-label>
            <input
              matInput
              type="number"
              step="0.000001"
              min="-90"
              max="90"
              formControlName="latitude"
            />
            @if (form.controls.latitude.invalid) {
              <mat-error>Entre -90 et 90.</mat-error>
            }
          </mat-form-field>
          <mat-form-field>
            <mat-label>Longitude</mat-label>
            <input
              matInput
              type="number"
              step="0.000001"
              min="-180"
              max="180"
              formControlName="longitude"
            />
            @if (form.controls.longitude.invalid) {
              <mat-error>Entre -180 et 180.</mat-error>
            }
          </mat-form-field>
        </div>
        @if (
          form.hasError('coordinates') &&
          (form.controls.latitude.touched || form.controls.longitude.touched)
        ) {
          <p class="form-error" role="alert">
            Renseignez la latitude et la longitude, ou aucune des deux.
          </p>
        } @else {
          <p class="muted hint">
            Facultatif : sans coordonnées, l'aéroport n'apparaît pas sur la carte.
          </p>
        }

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
      min-width: min(480px, 80vw);
      padding-top: 8px;
    }
    .row {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }
    .row mat-form-field {
      flex: 1 1 160px;
    }
    .iata {
      text-transform: uppercase;
    }
    .hint {
      font-size: 0.85rem;
      margin: 0 0 8px;
    }
    .form-error {
      color: var(--mat-sys-error);
      margin: 0 0 8px;
    }
  `,
})
export class AirportFormDialog {
  private readonly dialogRef = inject(MatDialogRef<AirportFormDialog, Airport>);
  private readonly api = inject(PlanitApi);

  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = new FormGroup(
    {
      iataCode: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.pattern(/^[A-Za-z]{3}$/)],
      }),
      name: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(150)],
      }),
      city: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(100)],
      }),
      country: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(100)],
      }),
      timezone: new FormControl('Europe/Paris', {
        nonNullable: true,
        validators: [Validators.required, timezoneValidator],
      }),
      latitude: new FormControl<number | null>(null, [Validators.min(-90), Validators.max(90)]),
      longitude: new FormControl<number | null>(null, [Validators.min(-180), Validators.max(180)]),
    },
    { validators: coordinatesValidator },
  );

  private readonly zoneQuery = toSignal(this.form.controls.timezone.valueChanges, {
    initialValue: '',
  });
  protected readonly zoneOptions = computed(() => {
    const query = this.zoneQuery().trim().toLowerCase();
    return TIMEZONES.filter((zone) => zone.toLowerCase().includes(query)).slice(0, 50);
  });

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const request: AirportRequest = {
      iataCode: value.iataCode.trim().toUpperCase(),
      name: value.name.trim(),
      city: value.city.trim(),
      country: value.country.trim(),
      timezone: value.timezone.trim(),
      latitude: value.latitude,
      longitude: value.longitude,
    };
    this.saving.set(true);
    this.error.set(null);
    this.api.createAirport(request).subscribe({
      next: (airport) => this.dialogRef.close(airport),
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        if (error.status === 409) {
          const iataCode = this.form.controls.iataCode;
          iataCode.setErrors({ duplicate: true });
          iataCode.markAsTouched();
        } else {
          const problem = error.error as ProblemDetail | null;
          const fieldErrors = problem?.errors ? Object.values(problem.errors).join(' ') : '';
          this.error.set(fieldErrors || describeHttpError(error));
        }
      },
    });
  }
}
