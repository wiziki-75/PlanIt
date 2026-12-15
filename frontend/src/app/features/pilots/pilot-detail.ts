import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AircraftType, Flight, Pilot } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { AuthService } from '../../core/auth/auth.service';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { FLIGHT_STATUS, MEDICAL_STATUS, PILOT_RANK } from '../../shared/labels';
import { upcomingFlights } from '../aircraft/aircraft.rules';
import { ageFrom, daysUntil } from '../profile/profile.rules';
import { PilotActions } from './pilot-actions';
import { pilotMedicalStatus } from './pilot.rules';

interface PilotDetails {
  pilot: Pilot;
  types: AircraftType[];
  flights: Flight[];
}

/** Fiche d'un pilote : fonction, qualifications, heures, validité médicale, prochains vols et historique. */
@Component({
  selector: 'app-pilot-detail',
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
  templateUrl: './pilot-detail.html',
  styleUrls: ['../../shared/list-page.scss', './pilot-detail.scss'],
})
export class PilotDetail implements OnInit {
  /** Identifiant lu dans l'URL (/pilots/:id). */
  readonly id = input.required<string>();

  private readonly api = inject(PlanitApi);
  private readonly actions = inject(PilotActions);
  private readonly auth = inject(AuthService);

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly details = signal<PilotDetails | undefined>(undefined);

  protected readonly canWrite = computed(() => this.auth.hasRole('admin') || this.auth.hasRole('planner'));
  protected readonly pilot = computed(() => this.details()?.pilot);
  protected readonly upcoming = computed(() => upcomingFlights(this.details()?.flights ?? []));
  protected readonly past = computed(() => {
    const now = Date.now();
    return (this.details()?.flights ?? [])
      .filter((f) => new Date(f.scheduledDeparture).getTime() < now)
      .sort((a, b) => b.scheduledDeparture.localeCompare(a.scheduledDeparture))
      .slice(0, 10);
  });
  protected readonly medical = computed(() => {
    const pilot = this.pilot();
    if (!pilot) return undefined;
    return {
      ...MEDICAL_STATUS[pilotMedicalStatus(pilot)],
      days: pilot.medicalExpiryDate ? daysUntil(pilot.medicalExpiryDate) : null,
    };
  });
  protected readonly age = computed(() => {
    const birthDate = this.pilot()?.birthDate;
    return birthDate ? ageFrom(birthDate) : null;
  });

  protected readonly rank = PILOT_RANK;
  protected readonly flightStatus = FLIGHT_STATUS;

  ngOnInit(): void {
    this.reload();
  }

  protected reload(): void {
    const id = Number(this.id());
    this.loading.set(true);
    this.failed.set(false);
    forkJoin({
      pilot: this.api.pilotById(id),
      types: this.api.aircraftTypes(),
      flights: this.api.flights({ pilotId: id }),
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

  protected edit(pilot: Pilot): void {
    this.actions.edit(this.details()?.types ?? [], pilot).subscribe((saved) => this.replace(saved));
  }

  protected deactivate(pilot: Pilot): void {
    this.actions.deactivate(pilot).subscribe((saved) => this.replace(saved));
  }

  protected reactivate(pilot: Pilot): void {
    this.actions.reactivate(pilot).subscribe((saved) => this.replace(saved));
  }

  private replace(saved: Pilot): void {
    this.details.update((details) => (details ? { ...details, pilot: saved } : details));
  }
}
