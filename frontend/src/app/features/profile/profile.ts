import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ProblemDetail, UserProfile } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { NotificationService } from '../../core/notification/notification.service';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { BadgeTone, StatusBadge } from '../../shared/components/status-badge/status-badge';
import { PILOT_RANK, USER_ROLE } from '../../shared/labels';
import { load } from '../../shared/load';
import { ageFrom, daysUntil, MedicalStatus, medicalStatus } from './profile.rules';

/** Lettres (accents compris), espaces, traits d'union et apostrophes. */
const NAME_PATTERN = /^\p{L}[\p{L} '’-]*$/u;
const NAME_MAX_LENGTH = 100;

const MEDICAL_STATUS: Record<MedicalStatus, { label: string; tone: BadgeTone }> = {
  VALID: { label: 'Valide', tone: 'success' },
  EXPIRING_SOON: { label: 'Expire bientôt', tone: 'warning' },
  EXPIRED: { label: 'Expirée', tone: 'danger' },
};

/** Valide un nom après suppression des espaces autour (« Martin » et « Martin  » sont acceptés). */
function nameValidator(control: AbstractControl<string>): ValidationErrors | null {
  const value = (control.value ?? '').trim();
  if (!value) return { required: true };
  if (value.length > NAME_MAX_LENGTH) return { maxlength: true };
  if (!NAME_PATTERN.test(value)) return { pattern: true };
  return null;
}

function nameControl(): FormControl<string> {
  return new FormControl('', { nonNullable: true, validators: [nameValidator] });
}

@Component({
  selector: 'app-profile',
  imports: [
    DatePipe,
    DecimalPipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    PageHeader,
    EmptyState,
    StatusBadge,
  ],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class Profile {
  private readonly api = inject(PlanitApi);
  private readonly notifications = inject(NotificationService);

  protected readonly loaded = load(this.api.myProfile());
  /** Profil affiché : celui chargé, puis celui renvoyé après enregistrement. */
  private readonly saved = signal<UserProfile | undefined>(undefined);
  protected readonly profile = computed(() => this.saved() ?? this.loaded.data());
  protected readonly saving = signal(false);

  protected readonly form = new FormGroup({
    firstName: nameControl(),
    lastName: nameControl(),
  });
  protected readonly maxLength = NAME_MAX_LENGTH;

  protected readonly roleLabel = computed(() => {
    const profile = this.profile();
    return profile ? USER_ROLE[profile.role] : '';
  });

  /** Bloc pilote : absent pour un admin (pilot = null). */
  protected readonly pilot = computed(() => {
    const pilot = this.profile()?.pilot;
    if (!pilot) {
      return null;
    }
    const status = medicalStatus(pilot.medicalExpiryDate);
    return {
      ...pilot,
      age: ageFrom(pilot.birthDate),
      rankLabel: PILOT_RANK[pilot.rank],
      medical: { status, ...MEDICAL_STATUS[status], days: daysUntil(pilot.medicalExpiryDate) },
    };
  });

  constructor() {
    effect(() => {
      const profile = this.profile();
      if (profile) {
        this.form.reset({ firstName: profile.firstName, lastName: profile.lastName });
      }
    });
  }

  protected errorMessage(field: 'firstName' | 'lastName'): string {
    const errors = this.form.controls[field].errors;
    if (!errors) return '';
    if (errors['required']) return 'Ce champ est obligatoire.';
    if (errors['maxlength']) return `${NAME_MAX_LENGTH} caractères maximum.`;
    if (errors['pattern']) {
      return 'Uniquement des lettres, espaces, traits d’union et apostrophes.';
    }
    if (errors['server']) return errors['server'] as string;
    return 'Valeur invalide.';
  }

  protected cancel(): void {
    const profile = this.profile();
    if (profile) {
      this.form.reset({ firstName: profile.firstName, lastName: profile.lastName });
    }
  }

  protected save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const { firstName, lastName } = this.form.getRawValue();
    this.saving.set(true);
    this.api.updateMyProfile({ firstName: firstName.trim(), lastName: lastName.trim() }).subscribe({
      next: (profile) => {
        this.saving.set(false);
        this.saved.set(profile);
        this.notifications.success('Profil mis à jour.');
      },
      // Le message général est déjà affiché par l'intercepteur : on marque seulement les champs.
      error: (error: unknown) => {
        this.saving.set(false);
        if (error instanceof HttpErrorResponse && error.status === 400) {
          this.showServerErrors(error.error as ProblemDetail | null);
        }
      },
    });
  }

  private showServerErrors(problem: ProblemDetail | null): void {
    for (const field of ['firstName', 'lastName'] as const) {
      if (problem?.errors?.[field]) {
        const control = this.form.controls[field];
        control.setErrors({ server: 'Valeur refusée par le serveur.' });
        control.markAsTouched();
      }
    }
  }
}
