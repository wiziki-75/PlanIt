import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { UserRole } from '../../core/api/api.models';
import { AuthService } from '../../core/auth/auth.service';
import { ThemeToggle } from '../../shared/components/theme-toggle/theme-toggle';
import { USER_ROLE } from '../../shared/labels';

interface NavItem {
  path: string;
  label: string;
  icon: string;
  /** Entrée réservée aux admins et planificateurs (voir plannerGuard) : planning et flotte. */
  plannerOnly?: boolean;
  /** Entrée réservée aux pilotes (voir pilotGuard). */
  pilotOnly?: boolean;
}

/**
 * Seuil sous lequel le menu ne reste plus ouvert à côté du contenu (tablette, téléphone) :
 * il s'ouvre par-dessus avec le bouton de la barre du haut et se referme après un choix.
 */
export const HANDSET_QUERY = '(max-width: 840px)';

/** Layout commun : barre du haut (avec l'utilisateur connecté), menu latéral et zone de contenu. */
@Component({
  selector: 'app-shell',
  imports: [
    ThemeToggle,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatSidenavModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatDividerModule,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  protected readonly auth = inject(AuthService);

  private readonly allItems: NavItem[] = [
    { path: '/my-space', label: 'Mon espace', icon: 'dashboard', pilotOnly: true },
    { path: '/my-planning', label: 'Mon planning', icon: 'calendar_month', pilotOnly: true },
    { path: '/planning', label: 'Planning', icon: 'view_timeline', plannerOnly: true },
    { path: '/flights', label: 'Vols', icon: 'flight_takeoff' },
    { path: '/map', label: 'Carte', icon: 'public' },
    { path: '/aircraft', label: 'Flotte', icon: 'airplanemode_active', plannerOnly: true },
    { path: '/pilots', label: 'Pilotes', icon: 'badge' },
    { path: '/requests', label: 'Demandes', icon: 'inbox' },
    { path: '/airports', label: 'Aéroports', icon: 'location_city' },
  ];

  protected readonly navItems = computed(() => {
    const planner = this.auth.hasRole('admin') || this.auth.hasRole('planner');
    const pilot = this.auth.hasRole('pilot');
    return this.allItems.filter((item) => (planner || !item.plannerOnly) && (pilot || !item.pilotOnly));
  });

  /** Le menu n'est utile qu'aux comptes qui ont un rôle PlanIt. */
  protected readonly showNav = computed(() => this.auth.hasAppRole());

  /** Petit écran : le menu passe par-dessus le contenu, fermé par défaut. */
  protected readonly handset = toSignal(
    inject(BreakpointObserver)
      .observe(HANDSET_QUERY)
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );

  protected readonly roleLabel = computed(() =>
    this.auth
      .roles()
      .map((role) => USER_ROLE[role.toUpperCase() as UserRole])
      .join(', '),
  );
}
