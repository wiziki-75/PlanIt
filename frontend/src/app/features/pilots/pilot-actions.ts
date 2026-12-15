import { formatDate } from '@angular/common';
import { Injectable, LOCALE_ID, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { EMPTY, Observable, map, switchMap } from 'rxjs';
import { AircraftType, Pilot } from '../../core/api/api.models';
import { PlanitApi } from '../../core/api/planit-api';
import { NotificationService } from '../../core/notification/notification.service';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/components/confirm-dialog/confirm-dialog';
import { upcomingFlights } from '../aircraft/aircraft.rules';
import { PilotFormData, PilotFormDialog } from './pilot-form-dialog';

/** Actions sur un pilote partagées par la liste et la fiche. Chaque action renvoie le pilote à jour. */
@Injectable({ providedIn: 'root' })
export class PilotActions {
  private readonly api = inject(PlanitApi);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly locale = inject(LOCALE_ID);

  /** Ouvre le formulaire d'ajout (sans pilote) ou de modification. */
  edit(types: AircraftType[], pilot?: Pilot): Observable<Pilot> {
    return this.dialog
      .open<PilotFormDialog, PilotFormData, Pilot>(PilotFormDialog, { data: { pilot, types } })
      .afterClosed()
      .pipe(
        switchMap((saved) => {
          if (!saved) return EMPTY;
          const name = `${saved.firstName} ${saved.lastName}`;
          this.notifications.success(pilot ? `${name} modifié.` : `${name} ajouté.`);
          return [saved];
        }),
      );
  }

  /**
   * Désactive un pilote (il n'est jamais supprimé : ses vols passés restent visibles).
   * S'il a des vols à venir, un avertissement les liste avant de confirmer.
   */
  deactivate(pilot: Pilot): Observable<Pilot> {
    const name = `${pilot.firstName} ${pilot.lastName}`;
    return this.api.flights({ pilotId: pilot.id, from: new Date().toISOString() }).pipe(
      switchMap((flights) => {
        const upcoming = upcomingFlights(flights);
        const data: ConfirmDialogData = upcoming.length
          ? {
              title: `Désactiver ${name} ?`,
              message:
                `Attention : ce pilote a ${upcoming.length} vol(s) à venir. ` +
                'Ils garderont ce pilote et devront être réaffectés.',
              details: upcoming
                .slice(0, 5)
                .map(
                  (f) =>
                    `${f.flightNumber} · ${f.departureAirport.iataCode} → ${f.arrivalAirport.iataCode} · ` +
                    formatDate(f.scheduledDeparture, 'EEE d MMM HH:mm', this.locale),
                ),
              warning: true,
              confirmLabel: 'Désactiver quand même',
            }
          : {
              title: `Désactiver ${name} ?`,
              message: 'Le pilote ne peut plus être affecté à un vol, mais il n’est pas supprimé : son historique reste visible.',
              confirmLabel: 'Désactiver',
            };
        return this.dialog.open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, { data }).afterClosed();
      }),
      switchMap((confirmed) => (confirmed ? this.setActive(pilot, false) : EMPTY)),
    );
  }

  reactivate(pilot: Pilot): Observable<Pilot> {
    return this.setActive(pilot, true);
  }

  private setActive(pilot: Pilot, active: boolean): Observable<Pilot> {
    const call = active ? this.api.reactivatePilot(pilot.id) : this.api.deactivatePilot(pilot.id);
    return call.pipe(
      map((saved) => {
        this.notifications.success(`${saved.firstName} ${saved.lastName} ${active ? 'réactivé' : 'désactivé'}.`);
        return saved;
      }),
    );
  }
}
