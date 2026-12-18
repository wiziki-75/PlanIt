import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../auth/auth.service';
import { THEME_STORAGE_KEY, ThemeService } from './theme.service';

describe('ThemeService', () => {
  let systemDark: boolean;
  let listeners: ((event: { matches: boolean }) => void)[];
  const userId = signal('');

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    systemDark = false;
    listeners = [];
    userId.set('');
    vi.stubGlobal('matchMedia', () => ({
      matches: systemDark,
      addEventListener: (_: string, listener: (event: { matches: boolean }) => void) => listeners.push(listener),
    }));
  });

  afterEach(() => vi.unstubAllGlobals());

  function create() {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { userId } }] });
    return TestBed.inject(ThemeService);
  }

  /** Thème posé sur <html>, une fois les effets exécutés. */
  function applied() {
    TestBed.tick();
    return document.documentElement.getAttribute('data-theme');
  }

  it('uses the light theme when the system is light', () => {
    expect(create().theme()).toBe('light');
    expect(applied()).toBe('light');
  });

  it('follows the system dark mode, and its changes, until the user chooses', () => {
    systemDark = true;
    const service = create();
    expect(applied()).toBe('dark');
    listeners.forEach((listener) => listener({ matches: false }));
    expect(service.theme()).toBe('light');
    expect(applied()).toBe('light');
  });

  it('stores the choice and keeps it over the system setting', () => {
    systemDark = true;
    create().toggle();
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(applied()).toBe('light');

    const reopened = create();
    listeners.forEach((listener) => listener({ matches: true }));
    expect(reopened.theme()).toBe('light');
  });

  it('keeps a separate choice for each account', () => {
    const service = create();
    userId.set('claire');
    service.toggle(); // Claire choisit le sombre
    expect(applied()).toBe('dark');
    expect(localStorage.getItem(`${THEME_STORAGE_KEY}.claire`)).toBe('dark');

    userId.set('karim'); // autre compte, sans choix : réglage du système (clair)
    expect(applied()).toBe('light');

    userId.set('claire');
    expect(applied()).toBe('dark');

    userId.set(''); // déconnecté : choix du visiteur, ici aucun
    expect(applied()).toBe('light');
  });

  it('uses the light theme when the system setting is unknown', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(create().theme()).toBe('light');
  });
});
