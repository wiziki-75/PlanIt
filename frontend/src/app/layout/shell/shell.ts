import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { UserRole } from '../../core/api/api.models';
import { AuthService } from '../../core/auth/auth.service';
import { USER_ROLE } from '../../shared/labels';

interface NavItem {
  path: string;
  label: string;
  icon: string;
}

/** Layout commun : barre du haut (avec l'utilisateur connecté), menu latéral et zone de contenu. */
@Component({
  selector: 'app-shell',
  imports: [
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

  protected readonly navItems: NavItem[] = [
    { path: '/flights', label: 'Vols', icon: 'flight_takeoff' },
    { path: '/map', label: 'Carte', icon: 'public' },
    { path: '/aircraft', label: 'Flotte', icon: 'airplanemode_active' },
    { path: '/pilots', label: 'Pilotes', icon: 'badge' },
    { path: '/requests', label: 'Demandes', icon: 'inbox' },
    { path: '/airports', label: 'Aéroports', icon: 'location_city' },
  ];

  /** Le menu n'est utile qu'aux utilisateurs qui ont accès au planning. */
  protected readonly showNav = computed(() => this.auth.hasAppRole());

  protected readonly roleLabel = computed(() =>
    this.auth
      .roles()
      .map((role) => USER_ROLE[role.toUpperCase() as UserRole])
      .join(', '),
  );
}
