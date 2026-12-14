import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { AuthService } from '../../core/auth/auth.service';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../shared/components/page-header/page-header';

/** Compte créé, mais sans rôle PlanIt : un administrateur doit lui en attribuer un dans Keycloak. */
@Component({
  selector: 'app-pending-access',
  imports: [MatButtonModule, PageHeader, EmptyState],
  template: `
    <app-page-header title="Compte en attente" />
    <app-empty-state
      icon="hourglass_empty"
      message="Votre compte {{ auth.username() }} ({{ auth.email() }}) est bien créé. Un administrateur doit maintenant vous attribuer un rôle (pilote, planificateur ou administrateur) pour accéder au planning."
    >
      <button mat-stroked-button (click)="auth.logout()">Se déconnecter</button>
    </app-empty-state>
  `,
})
export class PendingAccess {
  protected readonly auth = inject(AuthService);
}
