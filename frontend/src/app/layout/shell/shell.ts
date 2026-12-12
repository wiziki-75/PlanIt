import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

interface NavItem {
  path: string;
  label: string;
  icon: string;
}

/** Layout commun : barre du haut, menu latéral et zone de contenu. */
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
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  protected readonly navItems: NavItem[] = [
    { path: '/flights', label: 'Vols', icon: 'flight_takeoff' },
    { path: '/aircraft', label: 'Flotte', icon: 'airplanemode_active' },
    { path: '/pilots', label: 'Pilotes', icon: 'badge' },
    { path: '/airports', label: 'Aéroports', icon: 'location_city' },
  ];
}
