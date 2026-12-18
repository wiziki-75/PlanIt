import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { PlanitApi } from '../../core/api/planit-api';
import { AirportTimePipe } from '../../shared/airport-time.pipe';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { FLIGHT_STATUS } from '../../shared/labels';
import { load } from '../../shared/load';
import { flightDuration } from '../flights/flight.rules';
import {
  crewMate,
  delayLabel,
  formatMinutes,
  isInFlight,
  monthOf,
  nextFlight,
  pilotAlerts,
  PilotAlert,
  plannedHours,
  weekOf,
} from './pilot-dashboard.rules';

const ALERT_ICONS: Record<PilotAlert['tone'], string> = { danger: 'error', warning: 'warning', info: 'info' };

/**
 * Tableau de bord du pilote (PLANIT-9) : prochain vol, alertes et heures prévues.
 * L'API ne renvoie au pilote que ses propres vols et demandes ; les données sont relues à chaque visite.
 */
@Component({
  selector: 'app-pilot-dashboard',
  imports: [AirportTimePipe, RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule, EmptyState, PageHeader, StatusBadge],
  templateUrl: './pilot-dashboard.html',
  styleUrl: './pilot-dashboard.scss',
})
export class PilotDashboard {
  private readonly api = inject(PlanitApi);
  /** Heure de référence de la page : celle du chargement. */
  private readonly now = new Date();
  private readonly week = weekOf(this.now);
  private readonly month = monthOf(this.now);

  private readonly me = load(this.api.me());
  private readonly profile = load(this.api.myProfile());
  /** Depuis le début de la semaine ou du mois (le plus tôt), plus un jour pour un vol parti la veille. */
  private readonly flights = load(
    this.api.flights({ from: new Date(Math.min(this.week.start, this.month.start) - 86_400_000).toISOString() }),
  );
  private readonly requests = load(this.api.crewRequests());

  protected readonly loading = computed(
    () => this.me.loading() || this.profile.loading() || this.flights.loading() || this.requests.loading(),
  );
  protected readonly failed = computed(
    () => this.me.failed() || this.profile.failed() || this.flights.failed() || this.requests.failed(),
  );
  /** Compte pilote sans fiche pilote : rien à afficher. */
  protected readonly noPilotProfile = computed(() => !!this.me.data() && !this.me.data()!.pilotId);

  protected readonly firstName = computed(() => this.profile.data()?.firstName ?? '');

  protected readonly next = computed(() => {
    const flight = nextFlight(this.flights.data() ?? [], this.now);
    const pilotId = this.me.data()?.pilotId;
    if (!flight || !pilotId) return null;
    const myRole = flight.captain?.id === pilotId ? 'Commandant de bord' : 'Copilote';
    return {
      flight,
      status: FLIGHT_STATUS[flight.status],
      inFlight: isInFlight(flight),
      delay: delayLabel(flight),
      duration: flightDuration(flight.scheduledDeparture, flight.scheduledArrival),
      myRole,
      mate: crewMate(flight, pilotId),
      mateRole: myRole === 'Copilote' ? 'Commandant de bord' : 'Copilote',
    };
  });

  protected readonly alerts = computed(() =>
    pilotAlerts(this.flights.data() ?? [], this.requests.data() ?? [], this.profile.data()?.pilot ?? null, this.now).map(
      (alert) => ({ ...alert, icon: ALERT_ICONS[alert.tone] }),
    ),
  );

  protected readonly hours = computed(() => {
    const flights = this.flights.data() ?? [];
    const week = plannedHours(flights, this.week.start, this.week.end);
    const month = plannedHours(flights, this.month.start, this.month.end);
    return [
      { label: 'Cette semaine', value: formatMinutes(week.minutes), detail: flightCount(week.flights) },
      { label: 'Ce mois-ci', value: formatMinutes(month.minutes), detail: flightCount(month.flights) },
      {
        label: 'Total de vol',
        value: `${(this.profile.data()?.pilot?.flightHours ?? 0).toLocaleString('fr-FR')} h`,
        detail: 'depuis le début de carrière',
      },
    ];
  });
}

function flightCount(count: number): string {
  return count === 0 ? 'aucun vol prévu' : count === 1 ? '1 vol prévu' : `${count} vols prévus`;
}
