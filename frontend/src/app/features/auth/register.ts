import { Component, inject, input, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { ThemeToggle } from '../../shared/components/theme-toggle/theme-toggle';
import { AuthError, AuthService } from '../../core/auth/auth.service';
import { safeRedirect } from './login';

/** Les deux mots de passe saisis sont identiques. */
function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  return group.get('password')?.value === group.get('confirm')?.value ? null : { mismatch: true };
}

/**
 * Page d'inscription. Le compte est créé sans rôle : l'utilisateur est connecté tout de suite,
 * puis attend qu'un administrateur lui donne accès au planning.
 */
@Component({
  selector: 'app-register',
  imports: [ThemeToggle, ReactiveFormsModule, RouterLink, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule],
  styleUrl: './auth-page.scss',
  template: `
    <app-theme-toggle class="corner" />
    <main class="card">
      <div class="brand"><mat-icon>connecting_airports</mat-icon> PlanIt</div>
      <h1>Créer un compte</h1>

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      <form [formGroup]="form" (ngSubmit)="submit()">
        <div class="row">
          <mat-form-field appearance="outline">
            <mat-label>Prénom</mat-label>
            <input matInput formControlName="firstName" autocomplete="given-name" autofocus />
            <mat-error>Obligatoire.</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Nom</mat-label>
            <input matInput formControlName="lastName" autocomplete="family-name" />
            <mat-error>Obligatoire.</mat-error>
          </mat-form-field>
        </div>

        <mat-form-field appearance="outline">
          <mat-label>Identifiant</mat-label>
          <input matInput formControlName="username" autocomplete="username" />
          <mat-hint>Lettres, chiffres, point, tiret ou tiret bas</mat-hint>
          <mat-error>
            @if (form.controls.username.hasError('taken')) {
              Cet identifiant est déjà pris.
            } @else if (form.controls.username.hasError('required')) {
              Obligatoire.
            } @else {
              3 à 50 caractères : lettres, chiffres, point, tiret ou tiret bas.
            }
          </mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>E-mail</mat-label>
          <input matInput type="email" formControlName="email" autocomplete="email" />
          <mat-error>
            @if (form.controls.email.hasError('taken')) {
              Un compte existe déjà avec cet e-mail.
            } @else {
              Saisissez une adresse e-mail valide.
            }
          </mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Mot de passe</mat-label>
          <input matInput type="password" formControlName="password" autocomplete="new-password" />
          <mat-hint>8 caractères minimum</mat-hint>
          <mat-error>8 caractères minimum.</mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Confirmer le mot de passe</mat-label>
          <input matInput type="password" formControlName="confirm" autocomplete="new-password" />
          @if (form.hasError('mismatch') && form.controls.confirm.touched) {
            <mat-hint class="mismatch">Les mots de passe ne correspondent pas.</mat-hint>
          }
        </mat-form-field>

        <button mat-flat-button type="submit" [disabled]="busy()">
          {{ busy() ? 'Création…' : 'Créer mon compte' }}
        </button>
      </form>

      <p class="switch">
        Déjà un compte ?
        <a routerLink="/login" [queryParams]="redirect() ? { redirect: redirect() } : {}">Se connecter</a>
      </p>
    </main>
  `,
  styles: `
    .mismatch {
      color: var(--mat-sys-error);
    }
  `,
})
export class Register {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly redirect = input<string>();

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      firstName: ['', [Validators.required, Validators.maxLength(100)]],
      lastName: ['', [Validators.required, Validators.maxLength(100)]],
      username: [
        '',
        [Validators.required, Validators.minLength(3), Validators.maxLength(50), Validators.pattern(/^[a-zA-Z0-9._-]+$/)],
      ],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
      password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
      confirm: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    this.error.set('');
    const { confirm: _, ...registration } = this.form.getRawValue();
    try {
      await this.auth.register({
        ...registration,
        username: registration.username.trim(),
        email: registration.email.trim(),
      });
      await this.router.navigateByUrl(safeRedirect(this.redirect()));
    } catch (error) {
      if (error instanceof AuthError && error.field) {
        const control = this.form.controls[error.field];
        control.setErrors({ taken: true });
        control.markAsTouched();
      } else {
        this.error.set(error instanceof AuthError ? error.message : "L'inscription a échoué.");
      }
    } finally {
      this.busy.set(false);
    }
  }
}
