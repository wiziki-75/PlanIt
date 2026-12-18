import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { AuthService } from '../auth/auth.service';

export type Theme = 'light' | 'dark';

/**
 * Clé du choix dans le localStorage (aussi lue par le script de index.html) :
 * planit.theme pour un visiteur (pages de connexion), planit.theme.<id Keycloak> pour un compte connecté.
 */
export const THEME_STORAGE_KEY = 'planit.theme';

/**
 * Thème clair ou sombre de l'application, propre à chaque compte.
 * Par défaut, il suit le réglage du système (et ses changements) ; sans réglage connu, thème clair.
 * Dès que l'utilisateur choisit avec le bouton, son choix est enregistré dans le navigateur, pour son compte :
 * changer de compte applique le choix de l'autre compte.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly auth = inject(AuthService);
  private readonly media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

  private readonly systemTheme = signal<Theme>(this.media?.matches ? 'dark' : 'light');
  private readonly storageKey = computed(() =>
    this.auth.userId() ? `${THEME_STORAGE_KEY}.${this.auth.userId()}` : THEME_STORAGE_KEY,
  );
  /** Incrémenté à chaque choix : relit le stockage. */
  private readonly saved = signal(0);
  /** Choix enregistré pour le compte courant, ou null s'il n'a jamais choisi. */
  private readonly choice = computed(() => {
    this.saved();
    return readChoice(this.storageKey());
  });

  readonly theme = computed<Theme>(() => this.choice() ?? this.systemTheme());
  readonly isDark = computed(() => this.theme() === 'dark');

  constructor() {
    this.media?.addEventListener('change', (event) => this.systemTheme.set(event.matches ? 'dark' : 'light'));
    this.apply();
    // Réappliqué à chaque changement : choix, réglage du système, connexion ou changement de compte.
    effect(() => this.apply());
  }

  /** Passe au thème opposé et l'enregistre pour le compte courant. */
  toggle(): void {
    const next: Theme = this.isDark() ? 'light' : 'dark';
    try {
      localStorage.setItem(this.storageKey(), next);
    } catch {
      // stockage indisponible (navigation privée...) : on applique quand même pour cette page
      this.root.setAttribute('data-theme', next);
      return;
    }
    this.saved.update((n) => n + 1);
    this.apply();
  }

  private apply(): void {
    this.root.setAttribute('data-theme', this.theme());
  }
}

function readChoice(key: string): Theme | null {
  try {
    const stored = localStorage.getItem(key);
    return stored === 'light' || stored === 'dark' ? stored : null;
  } catch {
    return null;
  }
}
