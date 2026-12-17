import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { Flight } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { AuthService } from '../../core/auth/auth.service';
import { AirportTimePipe } from '../../shared/airport-time.pipe';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { FLIGHT_STATUS } from '../../shared/labels';
import { delayLabel, formatMinutes, isInFlight } from '../pilot-space/pilot-dashboard.rules';
import { flightDuration } from './flight.rules';

/**
 * Détail d'un vol (PLANIT-9) : horaires aux heures locales, retard, avion et équipage.
 * Un pilote n'ouvre que ses vols : l'API répond 404 pour les autres.
 */
@Component({
  selector: 'app-flight-detail',
  imports: [AirportTimePipe, RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule, EmptyState, PageHeader, StatusBadge],
  templateUrl: './flight-detail.html',
  styleUrl: './flight-detail.scss',
})
export class FlightDetail implements OnInit {
  /** Identifiant lu dans l'URL (/flights/:id). */
  readonly id = input.required<string>();

  private readonly api = inject(PlanitApi);
  private readonly auth = inject(AuthService);

  protected readonly loading = signal(true);
  /** 'not-found' : vol inexistant ou, pour un pilote, qui n'est pas le sien. */
  protected readonly error = signal<'not-found' | 'failed' | null>(null);
  protected readonly flight = signal<Flight | undefined>(undefined);

  /** Un pilote seul revient à son espace ; les autres à la liste des vols. */
  protected readonly back = computed(() =>
    this.auth.hasRole('admin') || this.auth.hasRole('planner')
      ? { link: '/flights', label: 'Retour aux vols' }
      : { link: '/my-space', label: 'Retour à mon espace' },
  );
  /** La fiche avion est réservée à ceux qui gèrent la flotte. */
  protected readonly canOpenAircraft = computed(() => this.auth.hasRole('admin') || this.auth.hasRole('planner'));

  protected readonly view = computed(() => {
    const flight = this.flight();
    if (!flight) return null;
    return {
      flight,
      status: isInFlight(flight) ? { label: 'En vol', tone: 'info' as const } : FLIGHT_STATUS[flight.status],
      cancelled: flight.status === 'CANCELLED',
      delayed: flight.status !== 'CANCELLED' && (flight.status === 'DELAYED' || flight.delayMinutes > 0),
      delay: delayLabel(flight),
      delayText: flight.delayMinutes > 0 ? formatMinutes(flight.delayMinutes) : '',
      duration: flightDuration(flight.scheduledDeparture, flight.scheduledArrival),
    };
  });

  ngOnInit(): void {
    this.reload();
  }

  protected reload(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.flightById(Number(this.id())).subscribe({
      next: (flight) => {
        this.flight.set(flight);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.error.set(error instanceof HttpErrorResponse && error.status === 404 ? 'not-found' : 'failed');
        this.loading.set(false);
      },
    });
  }
}
