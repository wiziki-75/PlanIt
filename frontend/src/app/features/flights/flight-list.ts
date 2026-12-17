import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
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
import { Flight, FlightStatus } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { AuthService } from '../../core/auth/auth.service';
import { AirportTimePipe } from '../../shared/airport-time.pipe';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { FLIGHT_STATUS } from '../../shared/labels';
import { load } from '../../shared/load';
import { FlightActions } from './flight-actions';
import { isCancellable } from './flight.rules';
import {
  defaultFlightFilters,
  FlightListFilters,
  isDefaultFlightFilters,
  isPeriodInverted,
  toApiFilters,
} from './flight-filters';

@Component({
  selector: 'app-flight-list',
  imports: [
    AirportTimePipe,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatTableModule,
    RouterLink,
    PageHeader,
    EmptyState,
    StatusBadge,
  ],
  templateUrl: './flight-list.html',
  styleUrls: ['../../shared/list-page.scss', './flight-list.scss'],
})
export class FlightList {
  private readonly api = inject(PlanitApi);
  private readonly auth = inject(AuthService);
  private readonly actions = inject(FlightActions);

  /** Créer et modifier des vols : admin et planificateur (les pilotes consultent). */
  protected readonly canWrite = computed(() => this.auth.hasRole('admin') || this.auth.hasRole('planner'));

  protected readonly filters = signal<FlightListFilters>(defaultFlightFilters());
  protected readonly periodInverted = computed(() => isPeriodInverted(this.filters()));
  protected readonly filtered = computed(() => !isDefaultFlightFilters(this.filters()));

  /** Filtrés par l'API : la liste est rechargée à chaque changement de filtre. */
  protected readonly flights = rxResource({
    params: () => toApiFilters(this.filters()),
    stream: ({ params }) => this.api.flights(params),
  });

  protected readonly aircraft = load(this.api.aircraft());
  protected readonly airports = load(this.api.airports());
  /** Pilotes : seulement utiles au formulaire, donc chargés pour ceux qui peuvent l'ouvrir. */
  protected readonly pilots = this.canWrite() ? load(this.api.pilots()) : null;
  /** Le formulaire a besoin des avions, des pilotes et des aéroports. */
  protected readonly formReady = computed(
    () => !!this.aircraft.data() && !!this.airports.data() && !!this.pilots?.data(),
  );
  protected readonly statuses = Object.entries(FLIGHT_STATUS) as [FlightStatus, { label: string }][];
  protected readonly columns = computed(() => {
    const columns = ['flightNumber', 'route', 'departure', 'arrival', 'aircraft', 'crew', 'status'];
    return this.canWrite() ? [...columns, 'actions'] : columns;
  });

  protected status(flight: Flight) {
    return FLIGHT_STATUS[flight.status];
  }

  protected setFilter<K extends keyof FlightListFilters>(key: K, value: FlightListFilters[K]): void {
    this.filters.update((filters) => ({ ...filters, [key]: value }));
  }

  protected resetFilters(): void {
    this.filters.set(defaultFlightFilters());
  }

  protected add(): void {
    this.actions.edit(this.formData()).subscribe(() => this.flights.reload());
  }

  protected edit(flight: Flight): void {
    this.actions.edit({ ...this.formData(), flight }).subscribe(() => this.flights.reload());
  }

  protected cancel(flight: Flight): void {
    this.actions.cancel(flight).subscribe(() => this.flights.reload());
  }

  protected fares(flight: Flight): void {
    const aircraft = this.aircraft.data()?.find((a) => a.id === flight.aircraft?.id);
    this.actions.fares({
      flight,
      capacity: aircraft?.seatCapacity ?? null,
      editable: this.canWrite() && flight.status !== 'CANCELLED',
    });
  }

  protected cancellable(flight: Flight): boolean {
    return isCancellable(flight);
  }

  private formData() {
    return {
      aircraft: this.aircraft.data() ?? [],
      pilots: this.pilots?.data() ?? [],
      airports: this.airports.data() ?? [],
    };
  }
}
