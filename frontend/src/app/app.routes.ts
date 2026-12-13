import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'flights' },
  {
    path: 'flights',
    title: 'Vols · PlanIt',
    loadComponent: () => import('./features/flights/flight-list').then((m) => m.FlightList),
  },
  {
    path: 'aircraft',
    title: 'Flotte · PlanIt',
    loadComponent: () => import('./features/aircraft/aircraft-list').then((m) => m.AircraftList),
  },
  {
    path: 'pilots',
    title: 'Pilotes · PlanIt',
    loadComponent: () => import('./features/pilots/pilot-list').then((m) => m.PilotList),
  },
  {
    path: 'airports',
    title: 'Aéroports · PlanIt',
    loadComponent: () => import('./features/airports/airport-list').then((m) => m.AirportList),
  },
  {
    path: '**',
    title: 'Page introuvable · PlanIt',
    loadComponent: () => import('./layout/not-found/not-found').then((m) => m.NotFound),
  },
];
