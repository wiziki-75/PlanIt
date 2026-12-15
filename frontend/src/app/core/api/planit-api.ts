import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SKIP_ERROR_NOTIFICATION } from '../error/http-error.interceptor';
import {
  Aircraft,
  AircraftRequest,
  AircraftType,
  Airport,
  CrewRequest,
  CrewRequestInput,
  CrewRequestStatus,
  Flight,
  Maintenance,
  MaintenanceRequest,
  Me,
  Pilot,
  PilotRequest,
  UpdateProfileRequest,
  UserProfile,
} from './api.models';

/** Accès à l'API REST. Les URLs sont relatives : /api est redirigé vers le backend (proxy ou nginx). */
@Injectable({ providedIn: 'root' })
export class PlanitApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api';

  /** Vols, éventuellement filtrés (ex. ceux d'un avion à partir d'une date). */
  flights(filters: { aircraftId?: number; pilotId?: number; from?: string; to?: string } = {}): Observable<Flight[]> {
    return this.http.get<Flight[]>(`${this.baseUrl}/flights`, { params: toParams(filters) });
  }

  aircraft(): Observable<Aircraft[]> {
    return this.http.get<Aircraft[]>(`${this.baseUrl}/aircraft`);
  }

  aircraftById(id: number): Observable<Aircraft> {
    return this.http.get<Aircraft>(`${this.baseUrl}/aircraft/${id}`);
  }

  /** Le formulaire affiche lui-même l'erreur (ex. immatriculation déjà utilisée). */
  createAircraft(request: AircraftRequest): Observable<Aircraft> {
    return this.http.post<Aircraft>(`${this.baseUrl}/aircraft`, request, { context: formContext() });
  }

  updateAircraft(id: number, request: AircraftRequest, options: { form?: boolean } = {}): Observable<Aircraft> {
    return this.http.put<Aircraft>(`${this.baseUrl}/aircraft/${id}`, request, {
      context: options.form ? formContext() : undefined,
    });
  }

  aircraftTypes(): Observable<AircraftType[]> {
    return this.http.get<AircraftType[]>(`${this.baseUrl}/aircraft-types`);
  }

  maintenances(filters: { aircraftId?: number } = {}): Observable<Maintenance[]> {
    return this.http.get<Maintenance[]>(`${this.baseUrl}/maintenances`, { params: toParams(filters) });
  }

  createMaintenance(request: MaintenanceRequest): Observable<Maintenance> {
    return this.http.post<Maintenance>(`${this.baseUrl}/maintenances`, request, { context: formContext() });
  }

  pilots(): Observable<Pilot[]> {
    return this.http.get<Pilot[]>(`${this.baseUrl}/pilots`);
  }

  pilotById(id: number): Observable<Pilot> {
    return this.http.get<Pilot>(`${this.baseUrl}/pilots/${id}`);
  }

  /** Le formulaire affiche lui-même l'erreur (ex. e-mail ou licence déjà utilisés). */
  createPilot(request: PilotRequest): Observable<Pilot> {
    return this.http.post<Pilot>(`${this.baseUrl}/pilots`, request, { context: formContext() });
  }

  updatePilot(id: number, request: PilotRequest): Observable<Pilot> {
    return this.http.put<Pilot>(`${this.baseUrl}/pilots/${id}`, request, { context: formContext() });
  }

  deactivatePilot(id: number): Observable<Pilot> {
    return this.http.post<Pilot>(`${this.baseUrl}/pilots/${id}/deactivate`, {});
  }

  reactivatePilot(id: number): Observable<Pilot> {
    return this.http.post<Pilot>(`${this.baseUrl}/pilots/${id}/reactivate`, {});
  }

  crewRequests(filters: { pilotId?: number; status?: CrewRequestStatus } = {}): Observable<CrewRequest[]> {
    return this.http.get<CrewRequest[]>(`${this.baseUrl}/crew-requests`, { params: toParams(filters) });
  }

  /** Une absence est refusée (409) tant que le pilote est affecté à un vol : la page affiche l'avertissement. */
  /** Le formulaire affiche lui-même l'erreur (ex. dates qui se chevauchent). */
  createCrewRequest(input: CrewRequestInput): Observable<CrewRequest> {
    return this.http.post<CrewRequest>(`${this.baseUrl}/crew-requests`, input, { context: formContext() });
  }

  approveCrewRequest(id: number): Observable<CrewRequest> {
    return this.http.post<CrewRequest>(`${this.baseUrl}/crew-requests/${id}/approve`, {}, { context: formContext() });
  }

  rejectCrewRequest(id: number): Observable<CrewRequest> {
    return this.http.post<CrewRequest>(`${this.baseUrl}/crew-requests/${id}/reject`, {});
  }

  airports(): Observable<Airport[]> {
    return this.http.get<Airport[]>(`${this.baseUrl}/airports`);
  }

  me(): Observable<Me> {
    return this.http.get<Me>(`${this.baseUrl}/me`);
  }

  /** Profil de l'utilisateur connecté : pas d'id dans l'URL, on ne peut voir que le sien. */
  myProfile(): Observable<UserProfile> {
    return this.http.get<UserProfile>(`${this.baseUrl}/me/profile`);
  }

  updateMyProfile(request: UpdateProfileRequest): Observable<UserProfile> {
    return this.http.put<UserProfile>(`${this.baseUrl}/me/profile`, request);
  }
}

/** Requête dont l'erreur est affichée dans le formulaire plutôt que dans une notification. */
function formContext(): HttpContext {
  return new HttpContext().set(SKIP_ERROR_NOTIFICATION, true);
}

/** Construit les paramètres d'URL en ignorant les valeurs absentes. */
function toParams(values: Record<string, string | number | undefined>): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== '') {
      params = params.set(key, value);
    }
  }
  return params;
}
