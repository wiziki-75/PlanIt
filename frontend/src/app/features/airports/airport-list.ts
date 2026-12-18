import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { Airport } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notification/notification.service';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { load } from '../../shared/load';
import { AirportFormDialog } from './airport-form-dialog';

/** Recherche sans tenir compte des majuscules ni des accents. */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function filterAirports(airports: Airport[], search: string): Airport[] {
  const query = normalize(search.trim());
  if (!query) return airports;
  return airports.filter((a) =>
    normalize(`${a.iataCode} ${a.name} ${a.city} ${a.country}`).includes(query),
  );
}

@Component({
  selector: 'app-airport-list',
  imports: [
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatTableModule,
    MatProgressSpinnerModule,
    PageHeader,
    EmptyState,
  ],
  template: `
    <app-page-header title="Aéroports" subtitle="Aéroports desservis">
      @if (canWrite()) {
        <button mat-flat-button (click)="add()">
          <mat-icon>add</mat-icon>
          Ajouter un aéroport
        </button>
      }
    </app-page-header>

    <div class="filters">
      <mat-form-field appearance="outline" class="search">
        <mat-label>Rechercher</mat-label>
        <mat-icon matPrefix>search</mat-icon>
        <input
          matInput
          placeholder="Code, nom, ville ou pays"
          [ngModel]="search()"
          (ngModelChange)="search.set($event)"
        />
      </mat-form-field>
    </div>

    @if (loaded.loading()) {
      <div class="loading"><mat-spinner diameter="40" /></div>
    } @else if (loaded.failed()) {
      <app-empty-state icon="cloud_off" message="Les aéroports n'ont pas pu être chargés." />
    } @else if (visible().length === 0) {
      <app-empty-state icon="search_off" message="Aucun aéroport ne correspond à cette recherche.">
        <button mat-button (click)="search.set('')">Effacer la recherche</button>
      </app-empty-state>
    } @else {
      <div class="table-container">
        <table mat-table [dataSource]="visible()">
          <ng-container matColumnDef="iataCode">
            <th mat-header-cell *matHeaderCellDef>Code</th>
            <td mat-cell *matCellDef="let a">
              <strong>{{ a.iataCode }}</strong>
            </td>
          </ng-container>
          <ng-container matColumnDef="name">
            <th mat-header-cell *matHeaderCellDef>Nom</th>
            <td mat-cell *matCellDef="let a">{{ a.name }}</td>
          </ng-container>
          <ng-container matColumnDef="city">
            <th mat-header-cell *matHeaderCellDef>Ville</th>
            <td mat-cell *matCellDef="let a">{{ a.city }}</td>
          </ng-container>
          <ng-container matColumnDef="country">
            <th mat-header-cell *matHeaderCellDef>Pays</th>
            <td mat-cell *matCellDef="let a">{{ a.country }}</td>
          </ng-container>
          <ng-container matColumnDef="timezone">
            <th mat-header-cell *matHeaderCellDef>Fuseau</th>
            <td mat-cell *matCellDef="let a">{{ a.timezone }}</td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr mat-row *matRowDef="let row; columns: columns"></tr>
        </table>
      </div>
      <p class="muted count">
        {{ visible().length }} aéroport(s) affiché(s) sur {{ airports().length }}
      </p>
    }
  `,
  styleUrls: ['../../shared/list-page.scss', './airport-list.scss'],
})
export class AirportList {
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  protected readonly loaded = load(inject(PlanitApi).airports());
  /** Aéroports ajoutés depuis le chargement. */
  private readonly added = signal<Airport[]>([]);
  protected readonly airports = computed(() =>
    [...(this.loaded.data() ?? []), ...this.added()].sort((a, b) =>
      a.iataCode.localeCompare(b.iataCode),
    ),
  );
  protected readonly search = signal('');
  protected readonly visible = computed(() => filterAirports(this.airports(), this.search()));

  protected readonly canWrite = computed(
    () => this.auth.hasRole('admin') || this.auth.hasRole('planner'),
  );
  protected readonly columns = ['iataCode', 'name', 'city', 'country', 'timezone'];

  protected add(): void {
    this.dialog
      .open<AirportFormDialog, void, Airport>(AirportFormDialog, { autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((airport) => {
        if (!airport) return;
        this.added.update((added) => [...added, airport]);
        this.notifications.success(`Aéroport ${airport.iataCode} ajouté.`);
      });
  }
}
