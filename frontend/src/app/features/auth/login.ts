import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { ThemeToggle } from '../../shared/components/theme-toggle/theme-toggle';
import { AuthError, AuthService } from '../../core/auth/auth.service';

/** Seules les adresses internes à l'application sont suivies après la connexion. */
export function safeRedirect(redirect: string | undefined): string {
  return redirect?.startsWith('/') && !redirect.startsWith('//') ? redirect : '/';
}

/** Page de connexion : identifiant (ou e-mail) et mot de passe, vérifiés par Keycloak. */
@Component({
  selector: 'app-login',
  imports: [ThemeToggle, ReactiveFormsModule, RouterLink, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule],
  styleUrl: './auth-page.scss',
  template: `
    <app-theme-toggle class="corner" />
    <main class="card">
      <div class="brand"><mat-icon>connecting_airports</mat-icon> PlanIt</div>
      <h1>Connexion</h1>

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      <form [formGroup]="form" (ngSubmit)="submit()">
        <mat-form-field appearance="outline">
          <mat-label>Identifiant ou e-mail</mat-label>
          <input matInput formControlName="username" autocomplete="username" autofocus />
          <mat-error>Saisissez votre identifiant.</mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Mot de passe</mat-label>
          <input
            matInput
            formControlName="password"
            autocomplete="current-password"
            [type]="showPassword() ? 'text' : 'password'"
          />
          <button
            mat-icon-button
            matSuffix
            type="button"
            [attr.aria-label]="showPassword() ? 'Masquer le mot de passe' : 'Afficher le mot de passe'"
            (click)="showPassword.set(!showPassword())"
          >
            <mat-icon>{{ showPassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
          </button>
          <mat-error>Saisissez votre mot de passe.</mat-error>
        </mat-form-field>

        <button mat-flat-button type="submit" [disabled]="busy()">
          {{ busy() ? 'Connexion…' : 'Se connecter' }}
        </button>
      </form>

      <p class="switch">
        Pas encore de compte ?
        <a routerLink="/register" [queryParams]="redirect() ? { redirect: redirect() } : {}">Créer un compte</a>
      </p>
    </main>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Page demandée avant la connexion (paramètre ?redirect=). */
  readonly redirect = input<string>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });
  protected readonly showPassword = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    this.error.set('');
    const { username, password } = this.form.getRawValue();
    try {
      await this.auth.login(username.trim(), password);
      await this.router.navigateByUrl(safeRedirect(this.redirect()));
    } catch (error) {
      this.error.set(error instanceof AuthError ? error.message : 'Connexion impossible.');
      this.form.controls.password.reset();
    } finally {
      this.busy.set(false);
    }
  }
}
