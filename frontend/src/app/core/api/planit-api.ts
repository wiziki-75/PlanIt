import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Aircraft, Airport, Flight, Me, Pilot } from './api.models';

/** Accès à l'API REST. Les URLs sont relatives : /api est redirigé vers le backend (proxy ou nginx). */
@Injectable({ providedIn: 'root' })
export class PlanitApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api';

  flights(): Observable<Flight[]> {
    return this.http.get<Flight[]>(`${this.baseUrl}/flights`);
  }

  aircraft(): Observable<Aircraft[]> {
    return this.http.get<Aircraft[]>(`${this.baseUrl}/aircraft`);
  }

  pilots(): Observable<Pilot[]> {
    return this.http.get<Pilot[]>(`${this.baseUrl}/pilots`);
  }

  airports(): Observable<Airport[]> {
    return this.http.get<Airport[]>(`${this.baseUrl}/airports`);
  }

  me(): Observable<Me> {
    return this.http.get<Me>(`${this.baseUrl}/me`);
  }
}
