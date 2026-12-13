import { Component, inject } from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { Aircraft } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { AIRCRAFT_STATUS } from '../../shared/labels';
import { load } from '../../shared/load';

@Component({
  selector: 'app-aircraft-list',
  imports: [MatTableModule, MatProgressSpinnerModule, PageHeader, EmptyState, StatusBadge],
  template: `
    <app-page-header title="Flotte" subtitle="Avions de la compagnie" />
    @if (aircraft.loading()) {
      <div class="loading"><mat-spinner diameter="40" /></div>
    } @else if (aircraft.failed()) {
      <app-empty-state icon="cloud_off" message="La flotte n'a pas pu être chargée." />
    } @else {
      <div class="table-container">
        <table mat-table [dataSource]="aircraft.data() ?? []">
          <ng-container matColumnDef="registration">
            <th mat-header-cell *matHeaderCellDef>Immatriculation</th>
            <td mat-cell *matCellDef="let a"><strong>{{ a.registration }}</strong></td>
          </ng-container>
          <ng-container matColumnDef="model">
            <th mat-header-cell *matHeaderCellDef>Modèle</th>
            <td mat-cell *matCellDef="let a">{{ a.manufacturer }} {{ a.model }}</td>
          </ng-container>
          <ng-container matColumnDef="seatCapacity">
            <th mat-header-cell *matHeaderCellDef>Sièges</th>
            <td mat-cell *matCellDef="let a">{{ a.seatCapacity }}</td>
          </ng-container>
          <ng-container matColumnDef="status">
            <th mat-header-cell *matHeaderCellDef>Statut</th>
            <td mat-cell *matCellDef="let a">
              <app-status-badge [label]="status(a).label" [tone]="status(a).tone" />
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr mat-row *matRowDef="let row; columns: columns"></tr>
        </table>
      </div>
    }
  `,
  styleUrl: '../../shared/list-page.scss',
})
export class AircraftList {
  protected readonly aircraft = load(inject(PlanitApi).aircraft());
  protected status(aircraft: Aircraft) {
    return AIRCRAFT_STATUS[aircraft.status];
  }

  protected readonly columns = ['registration', 'model', 'seatCapacity', 'status'];
}
