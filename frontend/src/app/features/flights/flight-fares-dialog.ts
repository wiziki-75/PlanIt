import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { CabinClass, Fare, FareRequest, Flight, ProblemDetail } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { describeHttpError } from '../../core/error/http-error.interceptor';
import { NotificationService } from '../../core/notification/notification.service';
import { CABIN_CLASS } from '../../shared/labels';
import { availableClasses, fareConflicts, loadFactor, remainingSeats, revenue, seatsSold, sortFares } from './fare.rules';

export interface FlightFaresData {
  flight: Flight;
  /** Sièges de l'avion affecté ; null sans avion (les places vendues ne sont alors pas limitées). */
  capacity: number | null;
  /** Faux pour un vol annulé ou un utilisateur sans droit d'écriture : consultation seule. */
  editable: boolean;
}

/** Tarifs d'un vol par classe, places vendues et recette. Les changements sont enregistrés un par un. */
@Component({
  selector: 'app-flight-fares-dialog',
  imports: [
    CurrencyPipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
  ],
  template: `
    <h2 mat-dialog-title>
      Tarifs du vol {{ data.flight.flightNumber }} · {{ data.flight.departureAirport.iataCode }} →
      {{ data.flight.arrivalAirport.iataCode }}
    </h2>
    <mat-dialog-content>
      @if (loading()) {
        <div class="loading"><mat-spinner diameter="32" /></div>
      } @else {
        @if (fares().length) {
          <table class="fares">
            <thead>
              <tr>
                <th>Classe</th>
                <th class="number">Prix</th>
                <th class="number">Places vendues</th>
                <th class="number">Recette</th>
                @if (data.editable) {
                  <th><span class="cdk-visually-hidden">Actions</span></th>
                }
              </tr>
            </thead>
            <tbody>
              @for (fare of fares(); track fare.id) {
                <tr [class.editing]="fare.id === editingId()">
                  <td>{{ cabinLabel(fare.cabinClass) }}</td>
                  <td class="number">{{ fare.price | currency: 'EUR' }}</td>
                  <td class="number">{{ fare.seatsSold }}</td>
                  <td class="number">{{ fare.price * fare.seatsSold | currency: 'EUR' }}</td>
                  @if (data.editable) {
                    <td class="actions">
                      <button mat-icon-button type="button" (click)="edit(fare)" [attr.aria-label]="'Modifier ' + cabinLabel(fare.cabinClass)">
                        <mat-icon>edit</mat-icon>
                      </button>
                      <button mat-icon-button type="button" (click)="remove(fare)" [attr.aria-label]="'Supprimer ' + cabinLabel(fare.cabinClass)">
                        <mat-icon>delete</mat-icon>
                      </button>
                    </td>
                  }
                </tr>
              }
            </tbody>
            <tfoot>
              <tr>
                <th>Total</th>
                <th></th>
                <th class="number">{{ totalSeats() }}{{ data.capacity !== null ? ' / ' + data.capacity : '' }}</th>
                <th class="number">{{ totalRevenue() | currency: 'EUR' }}</th>
                @if (data.editable) {
                  <th></th>
                }
              </tr>
            </tfoot>
          </table>
        } @else {
          <p class="muted">Aucun tarif pour ce vol.</p>
        }

        <p class="muted summary">
          @if (data.capacity === null) {
            Aucun avion affecté : le nombre de places vendues n'est pas limité.
          } @else {
            Remplissage {{ fill() }} % · {{ remaining() }} place(s) encore à vendre sur {{ data.capacity }}.
          }
        </p>

        @if (data.editable && (editingId() !== null || classes().length)) {
          <form [formGroup]="form" (ngSubmit)="save()" class="fare-form">
            <h3>{{ editingId() === null ? 'Ajouter un tarif' : 'Modifier le tarif' }}</h3>
            <div class="row">
              <mat-form-field>
                <mat-label>Classe</mat-label>
                <mat-select formControlName="cabinClass">
                  @for (cabin of classes(); track cabin) {
                    <mat-option [value]="cabin">{{ cabinLabel(cabin) }}</mat-option>
                  }
                </mat-select>
                @if (form.controls.cabinClass.hasError('required')) {
                  <mat-error>Choisissez une classe.</mat-error>
                }
              </mat-form-field>
              <mat-form-field>
                <mat-label>Prix (€)</mat-label>
                <input matInput type="number" min="0" step="0.01" formControlName="price" />
                @if (form.controls.price.hasError('required')) {
                  <mat-error>Le prix est obligatoire.</mat-error>
                } @else if (form.controls.price.hasError('min')) {
                  <mat-error>Le prix ne peut pas être négatif.</mat-error>
                }
              </mat-form-field>
              <mat-form-field>
                <mat-label>Places vendues</mat-label>
                <input matInput type="number" min="0" step="1" formControlName="seatsSold" />
                @if (form.controls.seatsSold.hasError('required')) {
                  <mat-error>Le nombre de places est obligatoire.</mat-error>
                } @else if (form.controls.seatsSold.hasError('min') || form.controls.seatsSold.hasError('pattern')) {
                  <mat-error>Un nombre entier positif.</mat-error>
                }
              </mat-form-field>
            </div>
            @for (conflict of conflicts(); track conflict.code) {
              <p class="conflict" role="alert"><mat-icon inline>error</mat-icon>{{ conflict.message }}</p>
            }
            @if (error()) {
              <p class="conflict" role="alert">{{ error() }}</p>
            }
            <div class="form-actions">
              @if (editingId() !== null) {
                <button mat-button type="button" (click)="reset()">Annuler la modification</button>
              }
              <button mat-flat-button type="submit" [disabled]="saving() || conflicts().length > 0">
                {{ editingId() === null ? 'Ajouter' : 'Enregistrer' }}
              </button>
            </div>
          </form>
        }
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Fermer</button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-dialog-content {
      min-width: min(600px, 85vw);
    }
    .loading {
      display: flex;
      justify-content: center;
      padding: 24px;
    }
    .fares {
      width: 100%;
      border-collapse: collapse;
    }
    .fares th,
    .fares td {
      padding: 6px 8px;
      text-align: left;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }
    .fares .number {
      text-align: right;
    }
    .fares .actions {
      text-align: right;
      white-space: nowrap;
    }
    tr.editing td {
      background: var(--mat-sys-surface-container);
    }
    .muted {
      color: var(--mat-sys-on-surface-variant);
    }
    .summary {
      margin: 12px 0;
    }
    h3 {
      margin: 8px 0;
      font: var(--mat-sys-title-small);
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .row > * {
      flex: 1 1 160px;
    }
    .conflict {
      color: var(--mat-sys-error);
      margin: 0 0 8px;
      display: flex;
      gap: 4px;
      align-items: center;
    }
    .form-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
  `,
})
export class FlightFaresDialog {
  protected readonly data = inject<FlightFaresData>(MAT_DIALOG_DATA);
  private readonly api = inject(PlanitApi);
  private readonly notifications = inject(NotificationService);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  private readonly loaded = signal<Fare[]>([]);
  protected readonly fares = computed(() => sortFares(this.loaded()));
  protected readonly editingId = signal<number | null>(null);

  protected readonly form = new FormGroup({
    cabinClass: new FormControl<CabinClass | null>(null, Validators.required),
    price: new FormControl<number | null>(null, [Validators.required, Validators.min(0)]),
    seatsSold: new FormControl<number | null>(0, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]),
  });
  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  protected readonly classes = computed(() => availableClasses(this.fares(), this.editingId()));
  protected readonly totalSeats = computed(() => seatsSold(this.fares()));
  protected readonly totalRevenue = computed(() => revenue(this.fares()));
  protected readonly fill = computed(() => loadFactor(this.data.capacity, this.fares()));
  protected readonly remaining = computed(() => remainingSeats(this.data.capacity, this.fares()));
  protected readonly conflicts = computed(() => {
    const v = this.value();
    return fareConflicts(
      { id: this.editingId(), cabinClass: v.cabinClass ?? null, price: v.price ?? null, seatsSold: v.seatsSold ?? null },
      this.fares(),
      this.data.capacity,
    );
  });

  constructor() {
    this.api.fares({ flightId: this.data.flight.id }).subscribe({
      next: (fares) => {
        this.loaded.set(fares);
        this.loading.set(false);
        this.reset();
      },
      error: () => this.loading.set(false),
    });
  }

  protected cabinLabel(cabin: CabinClass): string {
    return CABIN_CLASS[cabin];
  }

  protected edit(fare: Fare): void {
    this.editingId.set(fare.id);
    this.error.set(null);
    this.form.reset({ cabinClass: fare.cabinClass, price: Number(fare.price), seatsSold: fare.seatsSold });
  }

  /** Formulaire vide, sur la première classe encore libre. */
  protected reset(): void {
    this.editingId.set(null);
    this.error.set(null);
    this.form.reset({ cabinClass: availableClasses(this.fares())[0] ?? null, price: null, seatsSold: 0 });
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.conflicts().length) return;
    const value = this.form.getRawValue();
    const request: FareRequest = {
      flightId: this.data.flight.id,
      cabinClass: value.cabinClass!,
      price: value.price!,
      seatsSold: value.seatsSold!,
    };
    const editingId = this.editingId();
    this.saving.set(true);
    this.error.set(null);
    const call = editingId === null ? this.api.createFare(request) : this.api.updateFare(editingId, request);
    call.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.loaded.update((fares) => [...fares.filter((f) => f.id !== saved.id), saved]);
        this.notifications.success(`Tarif ${CABIN_CLASS[saved.cabinClass]} enregistré.`);
        this.reset();
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        const problem = error.error as ProblemDetail | null;
        const fieldErrors = problem?.errors ? Object.values(problem.errors).join(' ') : '';
        this.error.set(`Enregistrement refusé par le serveur : ${fieldErrors || describeHttpError(error)}`);
      },
    });
  }

  protected remove(fare: Fare): void {
    this.api.deleteFare(fare.id).subscribe(() => {
      this.loaded.update((fares) => fares.filter((f) => f.id !== fare.id));
      this.notifications.success(`Tarif ${CABIN_CLASS[fare.cabinClass]} supprimé.`);
      if (this.editingId() === null || this.editingId() === fare.id) this.reset();
    });
  }
}
