import { Component, computed, input, model } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { Aircraft, Airport } from '../../core/api/api.models';
import { NO_FILTERS, PlanningFilters } from './planning.rules';

/** Filtres du planning : type d'avion, aéroport, seulement les problèmes. */
@Component({
  selector: 'app-planning-filters',
  imports: [MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatSelectModule],
  template: `
    <mat-form-field subscriptSizing="dynamic">
      <mat-label>Type d'avion</mat-label>
      <mat-select [value]="filters().typeId" (valueChange)="set({ typeId: $event })">
        <mat-option [value]="null">Tous</mat-option>
        @for (type of types(); track type.id) {
          <mat-option [value]="type.id">{{ type.name }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
    <mat-form-field subscriptSizing="dynamic">
      <mat-label>Aéroport</mat-label>
      <mat-select [value]="filters().airportId" (valueChange)="set({ airportId: $event })">
        <mat-option [value]="null">Tous</mat-option>
        @for (airport of airports(); track airport.id) {
          <mat-option [value]="airport.id">{{ airport.city }} ({{ airport.iataCode }})</mat-option>
        }
      </mat-select>
    </mat-form-field>
    <mat-checkbox [checked]="filters().problemsOnly" (change)="set({ problemsOnly: $event.checked })">
      Seulement les problèmes
    </mat-checkbox>
    @if (active()) {
      <button mat-button (click)="filters.set(none)">Réinitialiser</button>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 16px;
    }
  `,
})
export class PlanningFiltersBar {
  readonly filters = model.required<PlanningFilters>();
  readonly types = input.required<Aircraft['aircraftType'][]>();
  readonly airports = input.required<Airport[]>();

  protected readonly none = NO_FILTERS;
  protected readonly active = computed(() => {
    const { typeId, airportId, problemsOnly } = this.filters();
    return typeId !== null || airportId !== null || problemsOnly;
  });

  protected set(change: Partial<PlanningFilters>): void {
    this.filters.update((filters) => ({ ...filters, ...change }));
  }
}
