import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ThemeService } from '../../../core/theme/theme.service';

/** Bouton qui passe du thème clair au thème sombre (et inversement). */
@Component({
  selector: 'app-theme-toggle',
  imports: [MatButtonModule, MatIconModule, MatTooltipModule],
  template: `
    <button
      mat-icon-button
      type="button"
      class="theme-toggle"
      [attr.aria-label]="label()"
      [matTooltip]="label()"
      (click)="theme.toggle()"
    >
      <mat-icon>{{ theme.isDark() ? 'light_mode' : 'dark_mode' }}</mat-icon>
    </button>
  `,
  // Prend la couleur du texte autour (barre du haut ou page de connexion).
  styles: `
    .theme-toggle {
      color: inherit;
    }
  `,
})
export class ThemeToggle {
  protected readonly theme = inject(ThemeService);
  protected label = () => (this.theme.isDark() ? 'Passer en mode clair' : 'Passer en mode sombre');
}
