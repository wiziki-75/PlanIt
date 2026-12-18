import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { Aircraft, AircraftStatus } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { AIRCRAFT_STATUS } from '../../shared/labels';
import { load } from '../../shared/load';
import { AircraftActions } from './aircraft-actions';
import {
  AircraftFilters,
  AircraftSort,
  AircraftSortColumn,
  DEFAULT_FILTERS,
  filterAircraft,
  sortAircraft,
} from './aircraft.rules';

@Component({
  selector: 'app-aircraft-list',
  imports: [
    DecimalPipe,
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatSortModule,
    MatTableModule,
    PageHeader,
    EmptyState,
    StatusBadge,
  ],
  templateUrl: './aircraft-list.html',
  styleUrls: ['../../shared/list-page.scss', './aircraft-list.scss'],
})
export class AircraftList {
  private readonly api = inject(PlanitApi);
  private readonly actions = inject(AircraftActions);

  private readonly loaded = load(this.api.aircraft());
  protected readonly loading = this.loaded.loading;
  protected readonly failed = this.loaded.failed;
  protected readonly types = load(this.api.aircraftTypes());

  /** Avions modifiés depuis le chargement (ajout, modification, désactivation). */
  private readonly changes = signal<Aircraft[]>([]);
  protected readonly fleet = computed(() => {
    const byId = new Map((this.loaded.data() ?? []).map((a) => [a.id, a]));
    for (const changed of this.changes()) byId.set(changed.id, changed);
    return [...byId.values()].sort((a, b) => a.registration.localeCompare(b.registration));
  });

  protected readonly filters = signal<AircraftFilters>({ ...DEFAULT_FILTERS });
  protected readonly sort = signal<AircraftSort>({ column: 'registration', direction: '' });
  protected readonly visible = computed(() => sortAircraft(filterAircraft(this.fleet(), this.filters()), this.sort()));

  protected readonly statuses = Object.entries(AIRCRAFT_STATUS) as [AircraftStatus, { label: string }][];
  protected readonly columns = ['registration', 'model', 'seatCapacity', 'flightHours', 'status', 'actions'];

  protected status(aircraft: Aircraft) {
    return AIRCRAFT_STATUS[aircraft.status];
  }

  protected setFilter<K extends keyof AircraftFilters>(key: K, value: AircraftFilters[K]): void {
    this.filters.update((filters) => ({ ...filters, [key]: value }));
  }

  protected resetFilters(): void {
    this.filters.set({ ...DEFAULT_FILTERS });
  }

  protected onSort(sort: Sort): void {
    this.sort.set({ column: sort.active as AircraftSortColumn, direction: sort.direction });
  }

  protected add(): void {
    this.actions.edit(this.types.data() ?? []).subscribe((saved) => this.remember(saved));
  }

  protected edit(aircraft: Aircraft): void {
    this.actions.edit(this.types.data() ?? [], aircraft).subscribe((saved) => this.remember(saved));
  }

  protected deactivate(aircraft: Aircraft): void {
    this.actions.deactivate(aircraft).subscribe((saved) => this.remember(saved));
  }

  protected reactivate(aircraft: Aircraft): void {
    this.actions.reactivate(aircraft).subscribe((saved) => this.remember(saved));
  }

  private remember(saved: Aircraft): void {
    this.changes.update((changes) => [...changes.filter((a) => a.id !== saved.id), saved]);
  }
}
