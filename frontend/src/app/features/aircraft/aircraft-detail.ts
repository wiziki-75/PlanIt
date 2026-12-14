import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  Aircraft,
  AircraftType,
  Flight,
  Maintenance,
  MaintenanceType,
} from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { NotificationService } from '../../core/notification/notification.service';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { AIRCRAFT_STATUS, FLIGHT_STATUS, MAINTENANCE_STATUS, MAINTENANCE_TYPE } from '../../shared/labels';
import { AircraftActions } from './aircraft-actions';
import { upcomingFlights } from './aircraft.rules';
import { MaintenanceFormData, MaintenanceFormDialog } from './maintenance-form-dialog';

interface AircraftDetails {
  aircraft: Aircraft;
  types: AircraftType[];
  flights: Flight[];
  maintenances: Maintenance[];
}

/** Fiche d'un avion : caractéristiques, prochains vols, vols passés et maintenances. */
@Component({
  selector: 'app-aircraft-detail',
  imports: [
    DatePipe,
    DecimalPipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    PageHeader,
    EmptyState,
    StatusBadge,
  ],
  templateUrl: './aircraft-detail.html',
  styleUrls: ['../../shared/list-page.scss', './aircraft-detail.scss'],
})
export class AircraftDetail implements OnInit {
  /** Identifiant lu dans l'URL (/aircraft/:id). */
  readonly id = input.required<string>();

  private readonly api = inject(PlanitApi);
  private readonly actions = inject(AircraftActions);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly details = signal<AircraftDetails | undefined>(undefined);

  protected readonly aircraft = computed(() => this.details()?.aircraft);
  protected readonly type = computed(() => {
    const details = this.details();
    return details?.types.find((t) => t.id === details.aircraft.aircraftType.id);
  });
  protected readonly upcoming = computed(() => upcomingFlights(this.details()?.flights ?? []));
  protected readonly past = computed(() => {
    const now = Date.now();
    return (this.details()?.flights ?? [])
      .filter((f) => new Date(f.scheduledDeparture).getTime() < now)
      .sort((a, b) => b.scheduledDeparture.localeCompare(a.scheduledDeparture))
      .slice(0, 10);
  });
  protected readonly maintenances = computed(() =>
    [...(this.details()?.maintenances ?? [])].sort((a, b) => b.startAt.localeCompare(a.startAt)),
  );

  protected readonly aircraftStatus = AIRCRAFT_STATUS;
  protected readonly flightStatus = FLIGHT_STATUS;
  protected readonly maintenanceStatus = MAINTENANCE_STATUS;
  protected readonly maintenanceType = MAINTENANCE_TYPE;

  ngOnInit(): void {
    this.reload();
  }

  protected reload(): void {
    const id = Number(this.id());
    this.loading.set(true);
    this.failed.set(false);
    forkJoin({
      aircraft: this.api.aircraftById(id),
      types: this.api.aircraftTypes(),
      flights: this.api.flights({ aircraftId: id }),
      maintenances: this.api.maintenances({ aircraftId: id }),
    }).subscribe({
      next: (details) => {
        this.details.set(details);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  protected edit(aircraft: Aircraft): void {
    this.actions.edit(this.details()?.types ?? [], aircraft).subscribe((saved) => this.replace(saved));
  }

  protected deactivate(aircraft: Aircraft): void {
    this.actions.deactivate(aircraft).subscribe((saved) => this.replace(saved));
  }

  protected reactivate(aircraft: Aircraft): void {
    this.actions.reactivate(aircraft).subscribe((saved) => this.replace(saved));
  }

  protected planMaintenance(aircraft: Aircraft, type: MaintenanceType): void {
    this.dialog
      .open<MaintenanceFormDialog, MaintenanceFormData, Maintenance>(MaintenanceFormDialog, {
        data: { aircraft, type },
      })
      .afterClosed()
      .subscribe((created) => {
        if (!created) return;
        this.notifications.success(type === 'REPAIR' ? 'Panne déclarée.' : 'Visite planifiée.');
        // La disponibilité de l'avion peut avoir changé : on recharge la fiche.
        this.reload();
      });
  }

  private replace(saved: Aircraft): void {
    this.details.update((details) => (details ? { ...details, aircraft: saved } : details));
  }
}
