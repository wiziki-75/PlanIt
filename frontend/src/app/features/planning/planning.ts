import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Observable, forkJoin, map, of, switchMap } from 'rxjs';
import { Aircraft, Flight } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { describeHttpError } from '../../core/error/http-error.interceptor';
import { NotificationService } from '../../core/notification/notification.service';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/components/confirm-dialog/confirm-dialog';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { load } from '../../shared/load';
import { formatInZone } from '../../shared/zoned-time';
import { FlightActions } from '../flights/flight-actions';
import { isoDay, startOfDay } from '../flights/flight-filters';
import { DayIndicatorsPanel } from './day-indicators';
import { FlightPanel, Suggestions } from './flight-panel';
import { PlanningFiltersBar } from './planning-filters';
import { FlightMove, PlanningGantt } from './planning-gantt';
import { Issue, PlanningData, allIssues, conflictsOn, needsAnotherAircraft, suggestAircraft } from './planning.issues';
import { NO_FILTERS, PlanningView, dayIndicators, loadWindow, periodOf, shiftDay } from './planning.rules';

/** Rythme de rechargement, comme la carte : statuts et retards changent pendant que le planning est affiché. */
const REFRESH_MS = 60_000;

/** Planning des vols par avion et indicateurs du jour. Réservé aux admins et planificateurs (plannerGuard). */
@Component({
  selector: 'app-planning',
  imports: [
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatProgressSpinnerModule,
    DayIndicatorsPanel,
    EmptyState,
    FlightPanel,
    PageHeader,
    PlanningFiltersBar,
    PlanningGantt,
  ],
  templateUrl: './planning.html',
  styleUrl: './planning.scss',
})
export class Planning {
  private readonly api = inject(PlanitApi);
  private readonly actions = inject(FlightActions);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  protected readonly now = signal(new Date());
  protected readonly view = signal<PlanningView>('day');
  /** Jour affiché. Dans la vue semaine, c'est celui des indicateurs. */
  protected readonly day = signal(isoDay(new Date()));
  /** Ne change pas quand on choisit un autre jour de la même semaine : rien n'est alors rechargé. */
  protected readonly period = computed(() => periodOf(this.day(), this.view()), {
    equal: (a, b) => a.start === b.start && a.end === b.end,
  });

  private readonly planning = rxResource({
    params: () => this.period(),
    stream: ({ params }): Observable<PlanningData> => {
      const window = loadWindow(params);
      return forkJoin({
        aircraft: this.api.aircraft(),
        pilots: this.api.pilots(),
        flights: this.api.flights(window),
        maintenances: this.api.maintenances(window),
        crewRequests: this.api.crewRequests({ status: 'APPROVED' }),
      });
    },
  });
  protected readonly failed = computed(() => !!this.planning.error());
  /** Pour le formulaire de modification et les filtres. */
  protected readonly airports = load(this.api.airports());

  /** Déplacement envoyé à l'API : le vol est déjà affiché sur le nouvel avion, en attendant la réponse. */
  protected readonly moving = signal<FlightMove | null>(null);

  protected readonly data = computed<PlanningData | null>(() => {
    if (!this.planning.hasValue()) return null;
    const data = this.planning.value();
    const move = this.moving();
    return move ? replaceFlight(data, { ...move.flight, aircraft: move.aircraft }) : data;
  });
  protected readonly issues = computed<Map<number, Issue[]>>(() => {
    const data = this.data();
    return data ? allIssues(data, this.now()) : new Map();
  });
  protected readonly indicators = computed(() => {
    const data = this.data();
    return data && dayIndicators(data, this.issues(), this.day(), this.now());
  });

  /** Les filtres ne changent que l'affichage du planning : les règles et les indicateurs voient tous les vols. */
  protected readonly filters = signal(NO_FILTERS);
  protected readonly aircraftTypes = computed(() => {
    const types = new Map(this.data()?.aircraft.map((a) => [a.aircraftType.id, a.aircraftType]));
    return [...types.values()].sort((a, b) => a.name.localeCompare(b.name));
  });

  protected readonly selectedId = signal<number | null>(null);
  protected readonly selected = computed(() => this.data()?.flights.find((f) => f.id === this.selectedId()) ?? null);
  protected readonly selectedIssues = computed(() => this.issues().get(this.selectedId() ?? -1) ?? []);

  /** Places déjà vendues du vol choisi, chargées seulement s'il faut proposer un autre avion. */
  private readonly selectedSeats = rxResource({
    params: () => {
      const flight = this.selected();
      return flight && needsAnotherAircraft(flight, this.selectedIssues()) ? flight.id : undefined;
    },
    stream: ({ params }) => this.seatsSold(params),
  });
  protected readonly suggestions = computed<Suggestions | null>(() => {
    const data = this.data();
    const flight = this.selected();
    if (!data || !flight || !this.selectedSeats.hasValue()) return null;
    return {
      aircraft: suggestAircraft(flight, data, this.now(), this.selectedSeats.value()),
      blocked: conflictsOn(flight, null, data).length > 0,
    };
  });

  /** Ex. « jeudi 17 décembre 2026 ». */
  protected readonly dayLabel = computed(() => longDate(this.day()));
  protected readonly periodLabel = computed(() => {
    const { days } = this.period();
    return days.length === 1 ? this.dayLabel() : `Du ${longDate(days[0])} au ${longDate(days.at(-1)!)}`;
  });
  /** Toutes les heures du planning sont dans le fuseau du navigateur, comme les filtres de la liste des vols. */
  protected readonly zoneLabel = computed(() => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return `${zone}, ${formatInZone(new Date(this.period().start), zone, 'offset')}`;
  });

  constructor() {
    const refresher = setInterval(() => {
      this.now.set(new Date());
      if (!this.moving()) this.reload();
    }, REFRESH_MS);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(refresher);
      // Le bouton « Annuler » n'a plus de sens une fois la page quittée.
      this.notifications.dismiss();
    });
  }

  /** Recharge en gardant le planning affiché. */
  protected reload(): void {
    this.planning.reload();
  }

  // --- Navigation ---

  protected shift(direction: 1 | -1): void {
    this.goTo(shiftDay(this.day(), direction * (this.view() === 'week' ? 7 : 1)));
  }

  protected today(): void {
    this.goTo(isoDay(new Date()));
  }

  /** Une date effacée ou incomplète dans le champ est ignorée. */
  protected goTo(day: string): void {
    if (!startOfDay(day)) return;
    this.day.set(day);
    this.selectedId.set(null);
  }

  // --- Vols ---

  protected edit(flight: Flight): void {
    const data = this.data();
    const airports = this.airports.data();
    if (!data || !airports) return;
    this.actions
      .edit({ flight, aircraft: data.aircraft, pilots: data.pilots, airports })
      .subscribe(() => this.reload());
  }

  protected cancel(flight: Flight): void {
    this.actions.cancel(flight).subscribe(() => this.reload());
  }

  /**
   * Change l'avion d'un vol. Les règles sont vérifiées ici pour expliquer tout de suite un refus, en français
   * et avec toutes les raisons ; l'API les revérifie. Refusé, le vol reprend sa place.
   * Annuler un déplacement (`isUndo`), c'est faire le déplacement inverse, avec les mêmes règles.
   */
  protected move(move: FlightMove, isUndo = false): void {
    if (this.moving()) return;
    // On n'annule que le dernier déplacement.
    this.notifications.dismiss();
    const data = this.data();
    const previous = data?.aircraft.find((a) => a.id === move.flight.aircraft?.id) ?? null;
    // Sans données (changement de période en cours), l'API est seule à vérifier.
    const conflicts = data ? conflictsOn(move.flight, move.aircraft, data) : [];
    if (conflicts.length) {
      this.refuse(
        move.flight,
        conflicts.map((c) => c.message),
      );
      return;
    }

    this.moving.set(move);
    this.seatProblem(move.flight, move.aircraft)
      .pipe(
        switchMap((problem) =>
          problem ? of(problem) : this.api.changeFlightAircraft(move.flight.id, move.aircraft?.id ?? null),
        ),
      )
      .subscribe({
        next: (result) => {
          if (typeof result === 'string') {
            this.moving.set(null);
            this.refuse(move.flight, [result]);
            return;
          }
          // Si l'utilisateur a changé de période entre-temps, il n'y a rien à mettre à jour à l'écran.
          if (this.planning.hasValue()) {
            this.planning.set(replaceFlight(this.planning.value(), result));
          }
          this.moving.set(null);
          const message = result.aircraft
            ? `Vol ${result.flightNumber} déplacé sur ${result.aircraft.registration}.`
            : `Vol ${result.flightNumber} sans avion : à affecter.`;
          if (isUndo) {
            this.notifications.success(message);
          } else {
            this.notifications
              .undoable(message)
              .subscribe(() => this.move({ flight: result, aircraft: previous }, true));
          }
        },
        error: (error: HttpErrorResponse) => {
          this.moving.set(null);
          this.refuse(move.flight, [describeHttpError(error)]);
          // Les règles étaient respectées d'après l'écran : il n'est plus à jour.
          this.reload();
        },
      });
  }

  /** Places déjà vendues : la seule règle qui demande une donnée absente du planning. */
  private seatProblem(flight: Flight, aircraft: Aircraft | null): Observable<string | null> {
    if (!aircraft) return of(null);
    return this.seatsSold(flight.id).pipe(
      map((sold) =>
        sold > aircraft.seatCapacity
          ? `${aircraft.registration} a ${aircraft.seatCapacity} places, mais ${sold} sont déjà vendues.`
          : null,
      ),
    );
  }

  private seatsSold(flightId: number): Observable<number> {
    return this.api
      .fares({ flightId })
      .pipe(map((fares) => fares.reduce((total, fare) => total + fare.seatsSold, 0)));
  }

  private refuse(flight: Flight, reasons: string[]): void {
    const place = flight.aircraft ? `reste sur ${flight.aircraft.registration}` : 'reste à affecter';
    this.dialog.open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, {
      data: {
        title: 'Déplacement refusé',
        message: `Le vol ${flight.flightNumber} ${place} :`,
        details: reasons,
        warning: true,
        confirmLabel: 'Compris',
        hideCancel: true,
      },
    });
  }
}

function replaceFlight(data: PlanningData, flight: Flight): PlanningData {
  return { ...data, flights: data.flights.map((f) => (f.id === flight.id ? flight : f)) };
}

function longDate(day: string): string {
  return startOfDay(day)!.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
