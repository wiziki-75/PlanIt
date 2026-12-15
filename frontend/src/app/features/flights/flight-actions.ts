import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { EMPTY, Observable, switchMap } from 'rxjs';
import { Flight } from '../../core/api/api.models';
import { NotificationService } from '../../core/notification/notification.service';
import { FlightFormData, FlightFormDialog } from './flight-form-dialog';

/** Actions sur un vol partagées par les pages (liste, planning). Chaque action renvoie le vol à jour. */
@Injectable({ providedIn: 'root' })
export class FlightActions {
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  /** Ouvre le formulaire de création (sans vol dans `data`) ou de modification. */
  edit(data: FlightFormData): Observable<Flight> {
    return this.dialog
      .open<FlightFormDialog, FlightFormData, Flight>(FlightFormDialog, { data, autoFocus: 'first-tabbable', maxWidth: '95vw' })
      .afterClosed()
      .pipe(
        switchMap((saved) => {
          if (!saved) return EMPTY;
          this.notifications.success(
            data.flight
              ? `Vol ${saved.flightNumber} modifié.`
              : `Vol ${saved.flightNumber} créé (${saved.departureAirport.iataCode} → ${saved.arrivalAirport.iataCode}).`,
          );
          return [saved];
        }),
      );
  }
}
