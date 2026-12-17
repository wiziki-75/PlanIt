import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Aircraft, Flight } from '../../core/api/api.models';
import { FLIGHT_STATUS, MAINTENANCE_STATUS, MAINTENANCE_TYPE } from '../../shared/labels';
import { startOfDay } from '../flights/flight-filters';
import { Issue, PlanningData, conflictsOn, moveWarnings } from './planning.issues';
import { Block, FlightBlock, NO_FILTERS, Period, PlanningFilters, planningRows, positionOf } from './planning.rules';

/** Vol déposé sur une autre rangée. `aircraft` est null pour la zone « à affecter ». */
export interface FlightMove {
  flight: Flight;
  aircraft: Aircraft | null;
}

/** Réponse affichée sur une rangée pendant un déplacement. */
interface Verdict {
  refused: boolean;
  label: string;
}

/** Textes d'un bloc, préparés une seule fois par chargement. */
interface BlockText {
  title: string;
  status: string;
  /** Classe CSS de la couleur du statut. */
  tone: string;
  /** Raison courte du problème le plus grave, écrite sur le bloc. */
  reason: string | null;
  severity: Issue['severity'] | null;
  /** Tout le détail : infobulle et lecteur d'écran. */
  description: string;
}

const HOUR_MS = 60 * 60 * 1000;
/** Largeur minimale de la frise, avant d'utiliser le défilement horizontal. */
const MIN_WIDTH = 980;
/** Colonne des avions (identique dans planning-gantt.scss). */
const HEADER_WIDTH = 150;

/**
 * Planning Gantt : une rangée par avion, plus la zone « à affecter ». Affiche et signale les gestes
 * (clic, glisser-déposer) ; c'est la page qui applique les règles et appelle l'API.
 * Glisser-déposer natif du navigateur : il fait aussi défiler le planning près des bords.
 */
@Component({
  selector: 'app-planning-gantt',
  imports: [MatIconModule],
  templateUrl: './planning-gantt.html',
  styleUrl: './planning-gantt.scss',
})
export class PlanningGantt {
  readonly data = input.required<PlanningData>();
  readonly issues = input.required<Map<number, Issue[]>>();
  readonly filters = input<PlanningFilters>(NO_FILTERS);
  readonly period = input.required<Period>();
  readonly now = input.required<Date>();
  /** Jour des indicateurs, mis en avant dans la vue semaine. */
  readonly day = input.required<string>();
  readonly selectedId = input<number | null>(null);
  readonly canMove = input(false);

  readonly flightSelect = output<Flight>();
  readonly daySelect = output<string>();
  readonly flightMove = output<FlightMove>();

  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');
  private readonly available = signal(0);
  protected readonly width = computed(() => Math.max(MIN_WIDTH, this.available() - HEADER_WIDTH));

  protected readonly rows = computed(() =>
    planningRows(this.data(), this.issues(), this.period(), this.width(), this.filters()).map((row) => ({
      ...row,
      key: row.aircraft?.id ?? 0,
      blocks: row.blocks.map((block) => ({ ...block, text: describe(block) })),
    })),
  );

  protected readonly isWeek = computed(() => this.period().days.length > 1);

  /** Graduations : les heures d'un jour, ou les jours d'une semaine. */
  protected readonly ticks = computed(() => {
    const period = this.period();
    const tick = (key: string, label: string, start: number, end: number) => {
      const left = positionOf(start, period, this.width());
      return { key, label, left, width: positionOf(end, period, this.width()) - left };
    };
    if (this.isWeek()) {
      return period.days.map((day) => {
        const start = startOfDay(day)!;
        const label = start.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
        return tick(day, label, start.getTime(), startOfDay(day, 1)!.getTime());
      });
    }
    // D'heure en heure réelle : un jour de changement d'heure en compte 23 ou 25.
    const hours = Array.from({ length: (period.end - period.start) / HOUR_MS }, (_, i) => period.start + i * HOUR_MS);
    return hours.map((time) =>
      tick(String(time), `${String(new Date(time).getHours()).padStart(2, '0')} h`, time, time + HOUR_MS),
    );
  });

  /** Position de l'heure actuelle, ou null si elle est hors de la période. */
  protected readonly nowLeft = computed(() => {
    const time = this.now().getTime();
    const period = this.period();
    return time >= period.start && time < period.end ? positionOf(time, period, this.width()) : null;
  });

  // --- Glisser-déposer ---

  protected readonly dragged = signal<FlightBlock | null>(null);
  /** Rangée survolée (clé de la rangée). */
  protected readonly hovered = signal<number | null>(null);

  /** Pendant le déplacement : pour chaque rangée, la raison d'un refus, ou ce qu'il faudra surveiller. */
  protected readonly verdicts = computed(() => {
    const flight = this.dragged()?.flight;
    if (!flight) return null;
    return new Map(
      this.rows().map((row): [number, Verdict] => {
        const conflict = conflictsOn(flight, row.aircraft, this.data())[0];
        if (conflict) return [row.key, { refused: true, label: conflict.label }];
        const warning = moveWarnings(flight, row.aircraft, this.data(), this.now(), this.issues())[0];
        return [row.key, { refused: false, label: warning ? `Possible · ${warning.label}` : 'Possible' }];
      }),
    );
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      // La frise s'adapte à la place disponible (ResizeObserver n'existe pas dans jsdom, utilisé par les tests).
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(([entry]) => this.available.set(Math.floor(entry.contentRect.width)));
      observer.observe(this.scroller().nativeElement);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected dragStart(event: DragEvent, block: FlightBlock): void {
    if (event.dataTransfer) {
      // Firefox ne commence le déplacement que si des données sont fournies.
      event.dataTransfer.setData('text/plain', block.flight.flightNumber);
      event.dataTransfer.effectAllowed = 'move';
    }
    this.dragged.set(block);
  }

  protected dragOver(event: DragEvent, rowKey: number): void {
    if (!this.dragged()) return;
    // Sans preventDefault, le navigateur interdit le dépôt.
    event.preventDefault();
    this.hovered.set(rowKey);
  }

  protected drop(event: DragEvent, aircraft: Aircraft | null): void {
    const flight = this.dragged()?.flight;
    if (!flight) return;
    event.preventDefault();
    this.dragEnd();
    if ((flight.aircraft?.id ?? null) !== (aircraft?.id ?? null)) {
      this.flightMove.emit({ flight, aircraft });
    }
  }

  protected dragEnd(): void {
    this.dragged.set(null);
    this.hovered.set(null);
  }
}

function describe(block: Block): BlockText {
  if (block.kind === 'maintenance') {
    const { maintenance } = block;
    const title = MAINTENANCE_TYPE[maintenance.type];
    const status = MAINTENANCE_STATUS[maintenance.status].label;
    const lines = [
      `Maintenance : ${title} · ${status}`,
      `${moment(maintenance.startAt)} → ${moment(maintenance.endAt)}`,
      maintenance.description,
      maintenance.comment,
    ];
    return {
      title,
      status,
      tone: `maintenance-${maintenance.status.toLowerCase()}`,
      reason: null,
      severity: null,
      description: lines.filter(Boolean).join('\n'),
    };
  }

  const { flight, issues } = block;
  const [from, to] = [flight.departureAirport.iataCode, flight.arrivalAirport.iataCode];
  const late = flight.delayMinutes > 0 && flight.status !== 'CANCELLED';
  const status = FLIGHT_STATUS[flight.status].label + (late ? ` · +${flight.delayMinutes} min` : '');
  const more = issues.length > 1 ? ` (+${issues.length - 1})` : '';
  return {
    title: `${flight.flightNumber} ${from}-${to}`,
    status,
    tone: flight.status.toLowerCase(),
    reason: issues.length ? issues[0].label + more : null,
    severity: issues[0]?.severity ?? null,
    description: [
      `Vol ${flight.flightNumber} · ${from} → ${to} · ${status}`,
      `${moment(flight.scheduledDeparture)} → ${moment(flight.scheduledArrival)}`,
      ...issues.map((issue) => `${issue.severity === 'conflict' ? 'Conflit' : 'À surveiller'} : ${issue.message}`),
    ].join('\n'),
  };
}

/** Ex. « 17/12 08:00 », à l'heure du navigateur comme tout le planning. */
function moment(instant: string): string {
  return new Date(instant).toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
