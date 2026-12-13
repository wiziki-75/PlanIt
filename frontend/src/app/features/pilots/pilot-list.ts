import { Component, inject } from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { Pilot } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { PILOT_RANK } from '../../shared/labels';
import { load } from '../../shared/load';

@Component({
  selector: 'app-pilot-list',
  imports: [MatTableModule, MatProgressSpinnerModule, PageHeader, EmptyState],
  template: `
    <app-page-header title="Pilotes" subtitle="Personnel navigant technique" />
    @if (pilots.loading()) {
      <div class="loading"><mat-spinner diameter="40" /></div>
    } @else if (pilots.failed()) {
      <app-empty-state icon="cloud_off" message="Les pilotes n'ont pas pu être chargés." />
    } @else {
      <div class="table-container">
        <table mat-table [dataSource]="pilots.data() ?? []">
          <ng-container matColumnDef="name">
            <th mat-header-cell *matHeaderCellDef>Nom</th>
            <td mat-cell *matCellDef="let p"><strong>{{ p.lastName }}</strong> {{ p.firstName }}</td>
          </ng-container>
          <ng-container matColumnDef="rank">
            <th mat-header-cell *matHeaderCellDef>Fonction</th>
            <td mat-cell *matCellDef="let p">{{ rank(p) }}</td>
          </ng-container>
          <ng-container matColumnDef="licenseNumber">
            <th mat-header-cell *matHeaderCellDef>Licence</th>
            <td mat-cell *matCellDef="let p">{{ p.licenseNumber }}</td>
          </ng-container>
          <ng-container matColumnDef="email">
            <th mat-header-cell *matHeaderCellDef>E-mail</th>
            <td mat-cell *matCellDef="let p">{{ p.email }}</td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr mat-row *matRowDef="let row; columns: columns"></tr>
        </table>
      </div>
    }
  `,
  styleUrl: '../../shared/list-page.scss',
})
export class PilotList {
  protected readonly pilots = load(inject(PlanitApi).pilots());
  protected rank(pilot: Pilot): string {
    return PILOT_RANK[pilot.rank];
  }

  protected readonly columns = ['name', 'rank', 'licenseNumber', 'email'];
}
