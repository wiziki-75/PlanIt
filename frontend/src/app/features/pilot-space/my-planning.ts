import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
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
import { isoDay } from '../flights/flight-filters';
import { MyPlanningView, calendarDays, calendarPeriod, dayTitle, periodTitle, shiftPeriod } from './my-planning.rules';
import { formatMinutes, monthOf, plannedHours } from './pilot-dashboard.rules';

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

/**
 * Planning personnel du pilote (PLANIT-9) : ses vols et ses absences, à la semaine ou au mois.
 * L'API ne renvoie au pilote que ses propres vols ; ils sont rechargés à chaque changement de période.
 */
@Component({
  selector: 'app-my-planning',
  imports: [
    AirportTimePipe,
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatProgressSpinnerModule,
    EmptyState,
    PageHeader,
    StatusBadge,
  ],
  templateUrl: './my-planning.html',
  styleUrl: './my-planning.scss',
})
export class MyPlanning {
  private readonly api = inject(PlanitApi);

  protected readonly weekdays = WEEKDAYS;
  protected readonly flightStatus = FLIGHT_STATUS;
  protected readonly view = signal<MyPlanningView>('week');
  /** Jour de référence : la période affichée est la semaine ou le mois qui le contient. */
  protected readonly day = signal(isoDay(new Date()));

  /** Ne change pas quand le jour reste dans la même période : rien n'est alors rechargé. */
  private readonly period = computed(() => calendarPeriod(this.day(), this.view()), {
    equal: (a, b) => a.start === b.start && a.end === b.end,
  });

  private readonly flights = rxResource({
    params: () => this.period(),
    stream: ({ params }) =>
      this.api.flights({ from: new Date(params.start).toISOString(), to: new Date(params.end).toISOString() }),
  });
  private readonly requests = load(this.api.crewRequests());

  protected readonly loading = computed(() => this.flights.isLoading() && !this.flights.hasValue());
  protected readonly failed = computed(() => !!this.flights.error());

  protected readonly title = computed(() => periodTitle(this.day(), this.view()));
  protected readonly days = computed(() =>
    calendarDays(
      this.day(),
      this.view(),
      this.flights.hasValue() ? this.flights.value() : [],
      this.requests.data() ?? [],
    ).map((d) => ({ ...d, title: dayTitle(d.day), date: Number(d.day.slice(8)) })),
  );

  /** Vols prévus (non annulés) et heures de la semaine ou du mois affiché. */
  protected readonly summary = computed(() => {
    const flights = this.flights.hasValue() ? this.flights.value() : [];
    const { start, end } = this.view() === 'week' ? this.period() : monthOf(new Date(`${this.day()}T12:00:00`));
    const hours = plannedHours(flights, start, end);
    if (!hours.flights) return 'Aucun vol prévu';
    const count = hours.flights === 1 ? '1 vol prévu' : `${hours.flights} vols prévus`;
    return `${count} · ${formatMinutes(hours.minutes)} de vol`;
  });

  protected shift(step: number): void {
    this.day.update((day) => shiftPeriod(day, this.view(), step));
  }

  protected today(): void {
    this.day.set(isoDay(new Date()));
  }

  /** Depuis le mois : ouvre la semaine du jour choisi. */
  protected openWeek(day: string): void {
    this.day.set(day);
    this.view.set('week');
  }
}
