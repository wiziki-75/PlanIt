import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormControl, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { CrewRequest, Flight, ProblemDetail } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { describeHttpError } from '../../core/error/http-error.interceptor';
import { AirportTimePipe } from '../../shared/airport-time.pipe';

export interface FlightIssueData {
  /** Le pilote connecté, membre de l'équipage du vol. */
  pilotId: number;
  flight: Flight;
}

/** Obligatoire et pas seulement des espaces (l'API refuse un message vide). */
function notBlank(control: AbstractControl<string>): ValidationErrors | null {
  return control.value?.trim() ? null : { required: true };
}

/**
 * Fenêtre « Signaler un problème » sur un vol (PLANIT-9) : envoie une demande FLIGHT_ISSUE, que l'admin
 * voit dans les demandes. Se ferme avec la demande créée.
 */
@Component({
  selector: 'app-flight-issue-dialog',
  imports: [AirportTimePipe, ReactiveFormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>Signaler un problème</h2>
    <form (ngSubmit)="send()">
      <mat-dialog-content class="fields">
        <p class="muted">
          Vol {{ data.flight.flightNumber }} · {{ data.flight.departureAirport.iataCode }} →
          {{ data.flight.arrivalAirport.iataCode }} ·
          {{ data.flight.scheduledDeparture | airportTime: data.flight.departureAirport.timezone }}
        </p>
        <mat-form-field>
          <mat-label>Description du problème</mat-label>
          <textarea
            matInput
            rows="5"
            maxlength="1000"
            [formControl]="message"
            placeholder="Ex. climatisation du poste en panne, retard de l'équipage au briefing…"
          ></textarea>
          <mat-hint align="end">{{ message.value.length }} / 1000</mat-hint>
          @if (message.invalid) {
            <mat-error>Décrivez le problème.</mat-error>
          }
        </mat-form-field>
        <p class="muted">L'administrateur verra votre signalement dans les demandes et pourra y répondre.</p>
        @if (error()) {
          <p class="form-error" role="alert">{{ error() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Annuler</button>
        <button mat-flat-button type="submit" [disabled]="sending()">
          {{ sending() ? 'Envoi…' : 'Envoyer le signalement' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .fields {
      display: flex;
      flex-direction: column;
      min-width: min(480px, 80vw);
    }
    .muted {
      color: var(--mat-sys-on-surface-variant);
      margin: 0 0 12px;
    }
    .form-error {
      color: var(--mat-sys-error);
      margin: 0;
    }
  `,
})
export class FlightIssueDialog {
  protected readonly data = inject<FlightIssueData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<FlightIssueDialog, CrewRequest>);
  private readonly api = inject(PlanitApi);

  protected readonly message = new FormControl('', { nonNullable: true, validators: [notBlank, Validators.maxLength(1000)] });
  protected readonly sending = signal(false);
  protected readonly error = signal<string | null>(null);

  protected send(): void {
    if (this.message.invalid) {
      this.message.markAsTouched();
      return;
    }
    this.sending.set(true);
    this.error.set(null);
    this.api
      .createCrewRequest({
        pilotId: this.data.pilotId,
        type: 'FLIGHT_ISSUE',
        flightId: this.data.flight.id,
        message: this.message.value.trim(),
      })
      .subscribe({
        next: (request) => this.dialogRef.close(request),
        error: (error: HttpErrorResponse) => {
          this.sending.set(false);
          const problem = error.error as ProblemDetail | null;
          this.error.set(problem?.detail ?? describeHttpError(error));
        },
      });
  }
}
