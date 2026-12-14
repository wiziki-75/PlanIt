import { Component, inject } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { UserRole } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { USER_ROLE } from '../../shared/labels';
import { load } from '../../shared/load';

/** Mon compte : ce que l'API sait de l'utilisateur connecté (GET /api/me). */
@Component({
  selector: 'app-account',
  imports: [MatCardModule, MatProgressSpinnerModule, PageHeader, EmptyState],
  template: `
    <app-page-header title="Mon compte" subtitle="Informations transmises par Keycloak à l'API" />
    @if (me.loading()) {
      <div class="loading"><mat-spinner diameter="40" /></div>
    } @else if (me.failed()) {
      <app-empty-state icon="cloud_off" message="Votre compte n'a pas pu être chargé." />
    } @else {
      @let user = me.data()!;
      <mat-card appearance="outlined" class="card">
        <mat-card-content>
          <dl>
            <dt>Nom</dt>
            <dd>{{ user.firstName }} {{ user.lastName }}</dd>
            <dt>Identifiant</dt>
            <dd>{{ user.username }}</dd>
            <dt>E-mail</dt>
            <dd>{{ user.email }}</dd>
            <dt>Rôles</dt>
            <dd>{{ roleLabels(user.roles) }}</dd>
            <dt>Utilisateur PlanIt</dt>
            <dd>{{ user.userId ? 'n° ' + user.userId : 'Aucun (e-mail inconnu de PlanIt)' }}</dd>
            <dt>Profil pilote</dt>
            <dd>{{ user.pilotId ? 'n° ' + user.pilotId : 'Aucun' }}</dd>
          </dl>
        </mat-card-content>
      </mat-card>
    }
  `,
  styleUrl: '../../shared/list-page.scss',
  styles: `
    .card {
      max-width: 560px;
    }
    dl {
      display: grid;
      grid-template-columns: max-content 1fr;
      gap: 12px 24px;
      margin: 0;
    }
    dt {
      color: var(--mat-sys-on-surface-variant);
    }
    dd {
      margin: 0;
    }
  `,
})
export class Account {
  protected readonly me = load(inject(PlanitApi).me());

  protected roleLabels(roles: UserRole[]): string {
    return roles.length ? roles.map((role) => USER_ROLE[role]).join(', ') : 'Aucun';
  }
}
