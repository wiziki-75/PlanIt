import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { RequestFormDialog, RequestFormData } from './request-form-dialog';
import { CrewRequest, CrewRequestStatus, Flight, ProblemDetail } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { AuthService } from '../../core/auth/auth.service';
import { describeHttpError } from '../../core/error/http-error.interceptor';
import { NotificationService } from '../../core/notification/notification.service';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/components/confirm-dialog/confirm-dialog';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { CREW_REQUEST_STATUS, CREW_REQUEST_TYPE } from '../../shared/labels';
import { load } from '../../shared/load';

/** Demandes des pilotes (congés, indisponibilités, vols) : le pilote les crée, l'administrateur les accepte ou les refuse. */
@Component({
  selector: 'app-request-list',
  imports: [
    DatePipe,
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatTableModule,
    PageHeader,
    EmptyState,
    StatusBadge,
  ],
  templateUrl: './request-list.html',
  styleUrls: ['../../shared/list-page.scss', './request-list.scss'],
})
export class RequestList {
  private readonly api = inject(PlanitApi);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  private readonly loaded = load(this.api.crewRequests());
  protected readonly loading = this.loaded.loading;
  protected readonly failed = this.loaded.failed;

  /** Seul un pilote crée une demande, pour lui-même : l'administrateur y répond. */
  protected readonly isPilot = computed(() => this.auth.hasRole('pilot'));
  private readonly me = this.isPilot() ? load(this.api.me()) : null;
  /** Ses vols (l'API ne renvoie que les siens) et les vols ouverts, pour les demandes liées à un vol. */
  private readonly myFlights = this.isPilot() ? load(this.api.flights()) : null;
  private readonly openFlights = this.isPilot() ? load(this.api.openFlights()) : null;
  protected readonly canCreate = computed(() => this.isPilot() && !!this.me?.data()?.pilotId);
  protected readonly formReady = computed(() => !!this.myFlights?.data() && !!this.openFlights?.data());

  /** Seul l'administrateur répond aux demandes. */
  protected readonly canDecide = computed(() => this.auth.hasRole('admin'));

  /** Demandes traitées depuis le chargement : elles remplacent celles de la liste. */
  private readonly changes = signal<CrewRequest[]>([]);
  protected readonly requests = computed(() => {
    const byId = new Map((this.loaded.data() ?? []).map((r) => [r.id, r]));
    for (const changed of this.changes()) byId.set(changed.id, changed);
    return [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });

  protected readonly status = signal<CrewRequestStatus | 'ALL'>('PENDING');
  protected readonly visible = computed(() =>
    this.requests().filter((r) => this.status() === 'ALL' || r.status === this.status()),
  );
  protected readonly pendingCount = computed(() => this.requests().filter((r) => r.status === 'PENDING').length);

  protected readonly statuses = Object.entries(CREW_REQUEST_STATUS) as [
    CrewRequestStatus,
    { label: string },
  ][];
  protected readonly columns = ['pilot', 'type', 'period', 'message', 'status', 'actions'];

  protected type(request: CrewRequest): string {
    return CREW_REQUEST_TYPE[request.type];
  }

  protected badge(request: CrewRequest) {
    return CREW_REQUEST_STATUS[request.status];
  }

  protected create(): void {
    const pilotId = this.me?.data()?.pilotId;
    if (!pilotId) return;
    const flights: Flight[] = (this.myFlights?.data() ?? []).filter(
      (f) => f.status !== 'ARRIVED' && f.status !== 'CANCELLED',
    );
    const openFlights = this.openFlights?.data() ?? [];
    this.dialog
      .open<RequestFormDialog, RequestFormData, CrewRequest>(RequestFormDialog, {
        data: { pilotId, flights, openFlights },
      })
      .afterClosed()
      .subscribe((created) => {
        if (!created) return;
        this.remember(created);
        this.status.set('PENDING');
        this.notifications.success('Demande envoyée.');
      });
  }

  protected approve(request: CrewRequest): void {
    this.api.approveCrewRequest(request.id).subscribe({
      next: (saved) => {
        this.remember(saved);
        this.notifications.success('Demande acceptée.');
      },
      error: (error: HttpErrorResponse) => this.approvalFailed(request, error),
    });
  }

  protected reject(request: CrewRequest): void {
    this.api.rejectCrewRequest(request.id).subscribe((saved) => {
      this.remember(saved);
      this.notifications.success('Demande refusée.');
    });
  }

  /**
   * Un congé ne peut pas être accepté tant que le pilote est affecté à un vol sur la période (409) :
   * l'avertissement liste ces vols pour que le planificateur remplace le pilote d'abord.
   */
  private approvalFailed(request: CrewRequest, error: HttpErrorResponse): void {
    const problem = error.error as ProblemDetail | null;
    const flightsConflict = error.status === 409 && /assigned to flights/.test(problem?.detail ?? '');
    if (!flightsConflict || !request.startDate || !request.endDate) {
      this.notifications.error(describeHttpError(error));
      return;
    }
    const to = new Date(`${request.endDate}T00:00:00Z`);
    to.setUTCDate(to.getUTCDate() + 1);
    this.api
      .flights({ pilotId: request.pilot.id, from: `${request.startDate}T00:00:00Z`, to: to.toISOString() })
      .subscribe((flights) => {
        const assigned = flights.filter((f) => f.status !== 'CANCELLED');
        const data: ConfirmDialogData = {
          title: 'Impossible d’accepter cette demande',
          message:
            `${request.pilot.fullName} est affecté à ${assigned.length || 'au moins un'} vol(s) pendant cette période. ` +
            'Remplacez le pilote sur ces vols avant d’accepter.',
          details: assigned.map((f) => `${f.flightNumber} · ${f.departureAirport.iataCode} → ${f.arrivalAirport.iataCode}`),
          warning: true,
          confirmLabel: 'Compris',
          hideCancel: true,
        };
        this.dialog.open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, { data });
      });
  }

  private remember(saved: CrewRequest): void {
    this.changes.update((changes) => [...changes.filter((r) => r.id !== saved.id), saved]);
  }
}
