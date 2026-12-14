import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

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
export class App {}
