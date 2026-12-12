import { Component, inject } from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { PlanitApi } from '../../core/api/planit-api';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { load } from '../../shared/load';

@Component({
  selector: 'app-airport-list',
  imports: [MatTableModule, MatProgressSpinnerModule, PageHeader, EmptyState],
  template: `
    <app-page-header title="Aéroports" subtitle="Aéroports desservis" />
    @if (airports.loading()) {
      <div class="loading"><mat-spinner diameter="40" /></div>
    } @else if (airports.failed()) {
      <app-empty-state icon="cloud_off" message="Les aéroports n'ont pas pu être chargés." />
    } @else {
      <div class="table-container">
        <table mat-table [dataSource]="airports.data() ?? []">
          <ng-container matColumnDef="iataCode">
            <th mat-header-cell *matHeaderCellDef>Code</th>
            <td mat-cell *matCellDef="let a"><strong>{{ a.iataCode }}</strong></td>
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
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr mat-row *matRowDef="let row; columns: columns"></tr>
        </table>
      </div>
    }
  `,
  styleUrl: '../../shared/list-page.scss',
})
export class AirportList {
  protected readonly airports = load(inject(PlanitApi).airports());
  protected readonly columns = ['iataCode', 'name', 'city', 'country'];
}
