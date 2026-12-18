import { catchError, of } from 'rxjs';
import { Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import * as L from 'leaflet';
import { Airport, Flight, RadarPosition } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { formatInZone } from '../../shared/zoned-time';
import { LiveFlight, airportPosition, liveFlights, route } from './map.rules';

/** Avion tourné vers le nord (cap 0°) : la rotation est appliquée selon le cap du vol. */
const PLANE_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/></svg>';

/** Rythme d'avancement de l'avion sur la carte, et de rechargement des vols depuis l'API. */
const TICK_MS = 1000;
const REFRESH_MS = 60_000;

interface Drawn {
  marker: L.Marker;
  line: L.Polyline;
}

/** Carte des vols en cours : position de chaque avion calculée côté front d'après les horaires. */
@Component({
  selector: 'app-flight-map',
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule, PageHeader],
  templateUrl: './flight-map.html',
  styleUrl: './flight-map.scss',
})
export class FlightMap {
  private readonly api = inject(PlanitApi);
  private readonly mapElement = viewChild.required<ElementRef<HTMLElement>>('map');

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  private readonly flights = signal<Flight[]>([]);
  private readonly airports = signal<Airport[]>([]);
  /** Positions réelles (radar) des vols retrouvés ; vide si le radar est indisponible : tout est alors simulé. */
  private readonly radar = signal<RadarPosition[]>([]);
  /** Heure courante, mise à jour chaque seconde : c'est elle qui fait avancer les avions. */
  private readonly now = signal(new Date());

  protected readonly live = computed<LiveFlight[]>(() => liveFlights(this.flights(), this.airports(), this.now(), this.radar()));

  /** Mention affichée sur la carte selon l'origine des positions. */
  protected readonly sourceLabel = computed(() => {
    const live = this.live();
    const real = live.filter((l) => l.source === 'radar').length;
    if (real === 0) return 'Positions simulées';
    return real === live.length ? 'Positions réelles (OpenSky)' : 'Positions réelles et simulées';
  });

  private map?: L.Map;
  private airportLayer = L.layerGroup();
  private readonly drawn = new Map<number, Drawn>();
  private readonly mapReady = signal(false);

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      this.map = L.map(this.mapElement().nativeElement, { worldCopyJump: true, minZoom: 2 }).setView([46, 2], 4);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(this.map);
      this.airportLayer.addTo(this.map);
      this.mapReady.set(true);
    });

    this.refresh();
    const ticker = setInterval(() => this.now.set(new Date()), TICK_MS);
    const refresher = setInterval(() => this.reload(), REFRESH_MS);
    destroyRef.onDestroy(() => {
      clearInterval(ticker);
      clearInterval(refresher);
      this.map?.remove();
    });

    effect(() => {
      if (this.mapReady()) this.drawAirports(this.airports());
    });
    effect(() => {
      if (this.mapReady()) this.drawFlights(this.live());
    });
  }

  protected refresh(): void {
    this.loading.set(true);
    this.failed.set(false);
    this.api.airports().subscribe({
      next: (airports) => this.airports.set(airports),
      error: () => this.fail(),
    });
    this.reload();
  }

  /** Recharge les vols : un changement de statut (décollage, arrivée) se voit sans recharger la page. */
  private reload(): void {
    this.api
      .radarPositions()
      .pipe(catchError(() => of([] as RadarPosition[])))
      .subscribe((positions) => this.radar.set(positions));
    this.api.flights().subscribe({
      next: (flights) => {
        this.flights.set(flights);
        this.loading.set(false);
        this.failed.set(false);
      },
      error: () => this.fail(),
    });
  }

  private fail(): void {
    this.failed.set(true);
    this.loading.set(false);
  }

  private drawAirports(airports: Airport[]): void {
    this.airportLayer.clearLayers();
    const points: L.LatLngTuple[] = [];
    for (const airport of airports) {
      const position = airportPosition(airport);
      if (!position) continue;
      points.push([position.lat, position.lng]);
      L.circleMarker([position.lat, position.lng], {
        radius: 5,
        color: '#1e3a8a',
        weight: 2,
        fillColor: '#ffffff',
        fillOpacity: 1,
      })
        .bindTooltip(`${airport.iataCode} · ${airport.city}`)
        .addTo(this.airportLayer);
    }
    if (points.length) this.map?.fitBounds(L.latLngBounds(points), { padding: [40, 40] });
  }

  /** Crée, déplace ou retire les avions et leur trajectoire selon les vols en cours. */
  private drawFlights(live: LiveFlight[]): void {
    const map = this.map;
    if (!map) return;
    const ids = new Set(live.map((l) => l.flight.id));
    for (const [id, drawn] of this.drawn) {
      if (!ids.has(id)) {
        drawn.marker.remove();
        drawn.line.remove();
        this.drawn.delete(id);
      }
    }
    for (const item of live) {
      const position: L.LatLngTuple = [item.position.lat, item.position.lng];
      let drawn = this.drawn.get(item.flight.id);
      if (!drawn) {
        const from = airportPosition(item.from)!;
        const to = airportPosition(item.to)!;
        const line = L.polyline(
          route(from, to).map((p): L.LatLngTuple => [p.lat, p.lng]),
          { color: '#0b57d0', weight: 2, opacity: 0.6, dashArray: '6 6' },
        ).addTo(map);
        const marker = L.marker(position, {
          icon: L.divIcon({ className: 'plane-icon', html: `<div class="plane">${PLANE_SVG}</div>`, iconSize: [32, 32], iconAnchor: [16, 16] }),
          keyboard: true,
          title: `Vol ${item.flight.flightNumber}`,
        })
          .bindPopup(() => popupContent(item))
          .addTo(map);
        drawn = { marker, line };
        this.drawn.set(item.flight.id, drawn);
      }
      drawn.marker.setLatLng(position);
      const plane = drawn.marker.getElement()?.querySelector<HTMLElement>('.plane');
      plane?.style.setProperty('transform', `rotate(${item.heading}deg)`);
      plane?.classList.toggle('radar', item.source === 'radar');
      // La fenêtre ouverte garde l'avancement à jour sans se refermer.
      if (drawn.marker.isPopupOpen()) drawn.marker.getPopup()?.setContent(popupContent(item));
    }
  }
}

/** Contenu de la fenêtre d'un avion : numéro de vol, trajet, avion et heure d'arrivée (texte, jamais de HTML). */
function popupContent(item: LiveFlight): HTMLElement {
  const { flight, from, to } = item;
  const root = document.createElement('div');
  const line = (text: string, className = 'popup-line') => {
    const element = document.createElement('div');
    element.className = className;
    element.textContent = text;
    root.appendChild(element);
  };
  line(`Vol ${flight.flightNumber}`, 'popup-title');
  line(`${from.iataCode} ${from.city} → ${to.iataCode} ${to.city}`);
  line(flight.aircraft ? `Avion : ${flight.aircraft.registration} · ${flight.aircraft.model}` : 'Avion : non affecté');
  line(`Arrivée prévue à ${formatInZone(flight.estimatedArrival, to.timezone, 'time')} (heure de ${to.city})`);
  if (flight.delayMinutes > 0) line(`Retard : ${flight.delayMinutes} min`, 'popup-line popup-delay');
  line(`Avancement : ${Math.round(item.progress * 100)} %`);
  if (item.source === 'radar') {
    if (item.altitudeMeters !== null) line(`Altitude : ${Math.round(item.altitudeMeters * 3.28084 / 100) * 100} ft`);
    if (item.speedKmh !== null) line(`Vitesse : ${Math.round(item.speedKmh)} km/h`);
    line('Position réelle (radar OpenSky)', 'popup-line popup-real');
  } else {
    line('Position simulée', 'popup-line');
  }
  return root;
}
