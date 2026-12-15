import { Component, inject } from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { Flight } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { AirportTimePipe } from '../../shared/airport-time.pipe';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { FLIGHT_STATUS } from '../../shared/labels';
import { load } from '../../shared/load';

@Component({
  selector: 'app-flight-list',
  imports: [AirportTimePipe, MatTableModule, MatProgressSpinnerModule, PageHeader, EmptyState, StatusBadge],
  templateUrl: './flight-list.html',
  styleUrl: '../../shared/list-page.scss',
})
export class FlightList {
  protected readonly flights = load(inject(PlanitApi).flights());
  protected status(flight: Flight) {
    return FLIGHT_STATUS[flight.status];
  }

  protected readonly columns = ['flightNumber', 'route', 'departure', 'arrival', 'aircraft', 'crew', 'status'];
}
