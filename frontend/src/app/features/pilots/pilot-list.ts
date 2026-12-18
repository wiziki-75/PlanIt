import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { Pilot, PilotRank } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { AuthService } from '../../core/auth/auth.service';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { MEDICAL_STATUS, PILOT_RANK } from '../../shared/labels';
import { load } from '../../shared/load';
import { PilotActions } from './pilot-actions';
import { DEFAULT_PILOT_FILTERS, PilotFilters, filterPilots, pilotMedicalStatus } from './pilot.rules';

@Component({
  selector: 'app-pilot-list',
  imports: [
    DatePipe,
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatTableModule,
    PageHeader,
    EmptyState,
    StatusBadge,
  ],
  templateUrl: './pilot-list.html',
  styleUrls: ['../../shared/list-page.scss', './pilot-list.scss'],
})
export class PilotList {
  private readonly api = inject(PlanitApi);
  private readonly actions = inject(PilotActions);
  private readonly auth = inject(AuthService);

  private readonly loaded = load(this.api.pilots());
  protected readonly loading = this.loaded.loading;
  protected readonly failed = this.loaded.failed;
  protected readonly types = load(this.api.aircraftTypes());

  /** Seuls l'administrateur et le planificateur modifient les pilotes. */
  protected readonly canWrite = computed(() => this.auth.hasRole('admin') || this.auth.hasRole('planner'));

  /** Pilotes modifiés depuis le chargement (ajout, modification, désactivation). */
  private readonly changes = signal<Pilot[]>([]);
  protected readonly pilots = computed(() => {
    const byId = new Map((this.loaded.data() ?? []).map((p) => [p.id, p]));
    for (const changed of this.changes()) byId.set(changed.id, changed);
    return [...byId.values()].sort(
      (a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName),
    );
  });

  protected readonly filters = signal<PilotFilters>({ ...DEFAULT_PILOT_FILTERS });
  protected readonly visible = computed(() => filterPilots(this.pilots(), this.filters()));

  protected readonly ranks = Object.entries(PILOT_RANK) as [PilotRank, string][];
  protected readonly columns = ['name', 'rank', 'licenseNumber', 'qualifications', 'medical', 'status', 'actions'];

  protected rank(pilot: Pilot): string {
    return PILOT_RANK[pilot.rank];
  }

  protected medical(pilot: Pilot) {
    return MEDICAL_STATUS[pilotMedicalStatus(pilot)];
  }

  protected setFilter<K extends keyof PilotFilters>(key: K, value: PilotFilters[K]): void {
    this.filters.update((filters) => ({ ...filters, [key]: value }));
  }

  protected resetFilters(): void {
    this.filters.set({ ...DEFAULT_PILOT_FILTERS });
  }

  protected add(): void {
    this.actions.edit(this.types.data() ?? []).subscribe((saved) => this.remember(saved));
  }

  protected edit(pilot: Pilot): void {
    this.actions.edit(this.types.data() ?? [], pilot).subscribe((saved) => this.remember(saved));
  }

  protected deactivate(pilot: Pilot): void {
    this.actions.deactivate(pilot).subscribe((saved) => this.remember(saved));
  }

  protected reactivate(pilot: Pilot): void {
    this.actions.reactivate(pilot).subscribe((saved) => this.remember(saved));
  }

  private remember(saved: Pilot): void {
    this.changes.update((changes) => [...changes.filter((p) => p.id !== saved.id), saved]);
  }
}
