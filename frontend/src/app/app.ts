import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ThemeService } from './core/theme/theme.service';

/** Composant racine : pages de connexion et d'inscription, ou l'application (Shell) une fois connecté. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `<router-outlet />`,
  styles: `
    :host {
      display: block;
      height: 100%;
    }
  `,
})
export class App {
  /** Démarré dès l'ouverture : suit le thème du système tant que l'utilisateur n'a pas choisi. */
  private readonly theme = inject(ThemeService);
}
