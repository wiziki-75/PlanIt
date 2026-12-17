import { Routes } from '@angular/router';
import { anonymousGuard, appRoleGuard, authGuard, homeRedirect, pilotGuard, plannerGuard } from './core/auth/auth.guards';
import { Shell } from './layout/shell/shell';

export const routes: Routes = [
  // Accueil : l'espace pilote pour un pilote, la liste des vols pour les autres, sinon la page de connexion.
  { path: '', pathMatch: 'full', redirectTo: homeRedirect },
  {
    path: 'login',
    title: 'Connexion · PlanIt',
    canActivate: [anonymousGuard],
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
  },
  {
    path: 'register',
    title: 'Créer un compte · PlanIt',
    canActivate: [anonymousGuard],
    loadComponent: () => import('./features/auth/register').then((m) => m.Register),
  },
  // Tout le reste exige une connexion et s'affiche dans le layout de l'application.
  {
    path: '',
    component: Shell,
    canActivateChild: [authGuard],
    children: [
      {
        path: 'pending',
        title: 'Compte en attente · PlanIt',
        loadComponent: () => import('./features/auth/pending-access').then((m) => m.PendingAccess),
      },
      // Pages métier : réservées aux comptes ayant un rôle PlanIt.
      {
        path: '',
        canActivateChild: [appRoleGuard],
        children: [
          {
            path: 'profile',
            title: 'Mon profil · PlanIt',
            loadComponent: () => import('./features/profile/profile').then((m) => m.Profile),
          },
          {
            path: 'my-space',
            title: 'Mon espace · PlanIt',
            canActivate: [pilotGuard],
            loadComponent: () => import('./features/pilot-space/pilot-dashboard').then((m) => m.PilotDashboard),
          },
          {
            path: 'my-planning',
            title: 'Mon planning · PlanIt',
            canActivate: [pilotGuard],
            loadComponent: () => import('./features/pilot-space/my-planning').then((m) => m.MyPlanning),
          },
          {
            path: 'planning',
            title: 'Planning · PlanIt',
            canActivate: [plannerGuard],
            loadComponent: () => import('./features/planning/planning').then((m) => m.Planning),
          },
          {
            path: 'flights',
            title: 'Vols · PlanIt',
            loadComponent: () => import('./features/flights/flight-list').then((m) => m.FlightList),
          },
          {
            path: 'flights/:id',
            title: 'Détail du vol · PlanIt',
            loadComponent: () => import('./features/flights/flight-detail').then((m) => m.FlightDetail),
          },
          {
            path: 'map',
            title: 'Carte des vols · PlanIt',
            loadComponent: () => import('./features/map/flight-map').then((m) => m.FlightMap),
          },
          {
            path: 'aircraft',
            title: 'Flotte · PlanIt',
            canActivate: [plannerGuard],
            loadComponent: () => import('./features/aircraft/aircraft-list').then((m) => m.AircraftList),
          },
          {
            path: 'aircraft/:id',
            title: 'Fiche avion · PlanIt',
            canActivate: [plannerGuard],
            loadComponent: () => import('./features/aircraft/aircraft-detail').then((m) => m.AircraftDetail),
          },
          {
            path: 'pilots',
            title: 'Pilotes · PlanIt',
            loadComponent: () => import('./features/pilots/pilot-list').then((m) => m.PilotList),
          },
          {
            path: 'pilots/:id',
            title: 'Fiche pilote · PlanIt',
            loadComponent: () => import('./features/pilots/pilot-detail').then((m) => m.PilotDetail),
          },
          {
            path: 'requests',
            title: 'Demandes · PlanIt',
            loadComponent: () => import('./features/requests/request-list').then((m) => m.RequestList),
          },
          {
            path: 'airports',
            title: 'Aéroports · PlanIt',
            loadComponent: () => import('./features/airports/airport-list').then((m) => m.AirportList),
          },
        ],
      },
      {
        path: '**',
        title: 'Page introuvable · PlanIt',
        loadComponent: () => import('./layout/not-found/not-found').then((m) => m.NotFound),
      },
    ],
  },
];
