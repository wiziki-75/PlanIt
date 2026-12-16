import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { EMPTY, Observable, map, switchMap } from 'rxjs';
import { Flight } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { NotificationService } from '../../core/notification/notification.service';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/components/confirm-dialog/confirm-dialog';
import { formatInZone } from '../../shared/zoned-time';
import { FlightFaresData, FlightFaresDialog } from './flight-fares-dialog';
import { FlightFormData, FlightFormDialog } from './flight-form-dialog';
import { releasedResources } from './flight.rules';

/** Actions sur un vol partagées par les pages (liste, planning). Chaque action renvoie le vol à jour. */
@Injectable({ providedIn: 'root' })
export class FlightActions {
  private readonly api = inject(PlanitApi);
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

  /**
   * Annule un vol après confirmation. Il n'est pas supprimé : il reste visible dans la liste,
   * garde son avion et son équipage pour l'historique, mais ne les bloque plus (ils redeviennent disponibles).
   */
  cancel(flight: Flight): Observable<Flight> {
    const route = `${flight.departureAirport.iataCode} → ${flight.arrivalAirport.iataCode}`;
    const departure = formatInZone(flight.scheduledDeparture, flight.departureAirport.timezone, 'datetime', true);
    const released = releasedResources(flight);
    const data: ConfirmDialogData = {
      title: `Annuler le vol ${flight.flightNumber} ?`,
      message:
        `Vol ${route} du ${departure}. Il restera visible dans la liste avec le statut « Annulé ».` +
        (released.length ? ' Ces ressources redeviendront disponibles pour d’autres vols :' : ''),
      details: released,
      warning: true,
      confirmLabel: 'Annuler le vol',
    };
    return this.dialog
      .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, { data })
      .afterClosed()
      .pipe(
        switchMap((confirmed) => (confirmed ? this.api.changeFlightStatus(flight.id, { status: 'CANCELLED' }) : EMPTY)),
        map((saved) => {
          this.notifications.success(`Vol ${saved.flightNumber} annulé.`);
          return saved;
        }),
      );
  }

  /** Ouvre les tarifs du vol (consultation seule pour un vol annulé). */
  fares(data: FlightFaresData): void {
    this.dialog.open<FlightFaresDialog, FlightFaresData>(FlightFaresDialog, { data, maxWidth: '95vw' });
  }
}
