import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { Flight, FlightStatus } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { AirportTimePipe } from '../../shared/airport-time.pipe';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { FLIGHT_STATUS } from '../../shared/labels';
import { load } from '../../shared/load';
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
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatTableModule,
    PageHeader,
    EmptyState,
    StatusBadge,
  ],
  templateUrl: './flight-list.html',
  styleUrls: ['../../shared/list-page.scss', './flight-list.scss'],
})
export class FlightList {
  private readonly api = inject(PlanitApi);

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
  protected readonly statuses = Object.entries(FLIGHT_STATUS) as [FlightStatus, { label: string }][];
  protected readonly columns = ['flightNumber', 'route', 'departure', 'arrival', 'aircraft', 'crew', 'status'];

  protected status(flight: Flight) {
    return FLIGHT_STATUS[flight.status];
  }

  protected setFilter<K extends keyof FlightListFilters>(key: K, value: FlightListFilters[K]): void {
    this.filters.update((filters) => ({ ...filters, [key]: value }));
  }

  protected resetFilters(): void {
    this.filters.set(defaultFlightFilters());
  }
}
