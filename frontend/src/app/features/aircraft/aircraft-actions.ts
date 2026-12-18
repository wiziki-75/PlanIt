import { formatDate } from '@angular/common';
import { Injectable, LOCALE_ID, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { EMPTY, Observable, map, switchMap } from 'rxjs';
import { Aircraft, AircraftRequest, AircraftType } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { NotificationService } from '../../core/notification/notification.service';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/components/confirm-dialog/confirm-dialog';
import { AircraftFormData, AircraftFormDialog } from './aircraft-form-dialog';
import { upcomingFlights } from './aircraft.rules';

/** Actions sur un avion partagées par la liste et la fiche. Chaque action renvoie l'avion à jour. */
@Injectable({ providedIn: 'root' })
export class AircraftActions {
  private readonly api = inject(PlanitApi);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly locale = inject(LOCALE_ID);

  /** Ouvre le formulaire d'ajout (sans avion) ou de modification. */
  edit(types: AircraftType[], aircraft?: Aircraft): Observable<Aircraft> {
    return this.dialog
      .open<AircraftFormDialog, AircraftFormData, Aircraft>(AircraftFormDialog, { data: { aircraft, types } })
      .afterClosed()
      .pipe(
        switchMap((saved) => {
          if (!saved) return EMPTY;
          this.notifications.success(aircraft ? `${saved.registration} modifié.` : `${saved.registration} ajouté à la flotte.`);
          return [saved];
        }),
      );
  }

  /**
   * Désactive un avion (il n'est jamais supprimé : ses vols passés restent visibles).
   * S'il a des vols à venir, un avertissement les liste avant de confirmer.
   */
  deactivate(aircraft: Aircraft): Observable<Aircraft> {
    return this.api.flights({ aircraftId: aircraft.id, from: new Date().toISOString() }).pipe(
      switchMap((flights) => {
        const upcoming = upcomingFlights(flights);
        const data: ConfirmDialogData = upcoming.length
          ? {
              title: `Désactiver ${aircraft.registration} ?`,
              message:
                `Attention : cet avion a ${upcoming.length} vol(s) à venir. ` +
                'Ils garderont cet avion et devront être réaffectés.',
              details: upcoming.slice(0, 5).map(
                (f) =>
                  `${f.flightNumber} · ${f.departureAirport.iataCode} → ${f.arrivalAirport.iataCode} · ` +
                  formatDate(f.scheduledDeparture, 'EEE d MMM HH:mm', this.locale),
              ),
              warning: true,
              confirmLabel: 'Désactiver quand même',
            }
          : {
              title: `Désactiver ${aircraft.registration} ?`,
              message: "L'avion sort de la flotte mais n'est pas supprimé : son historique reste visible.",
              confirmLabel: 'Désactiver',
            };
        return this.dialog.open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, { data }).afterClosed();
      }),
      switchMap((confirmed) => (confirmed ? this.setActive(aircraft, false) : EMPTY)),
    );
  }

  reactivate(aircraft: Aircraft): Observable<Aircraft> {
    return this.setActive(aircraft, true);
  }

  private setActive(aircraft: Aircraft, active: boolean): Observable<Aircraft> {
    const request: AircraftRequest = {
      registration: aircraft.registration,
      aircraftTypeId: aircraft.aircraftType.id,
      inServiceDate: aircraft.inServiceDate ?? new Date().toISOString().slice(0, 10),
      flightHours: aircraft.flightHours,
      active,
    };
    return this.api.updateAircraft(aircraft.id, request).pipe(
      map((saved) => {
        this.notifications.success(`${saved.registration} ${active ? 'réactivé' : 'désactivé'}.`);
        return saved;
      }),
    );
  }
}
