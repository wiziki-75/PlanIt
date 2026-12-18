import { computed, signal } from '@angular/core';
import { AppRole } from './auth.config';
import { AuthService } from './auth.service';

/** Faux AuthService pour les tests : aucun appel à Keycloak. */
export function fakeAuthService(options: { roles?: AppRole[]; authenticated?: boolean; token?: string } = {}) {
  const authenticated = signal(options.authenticated ?? true);
  const roles = signal<AppRole[]>(options.roles ?? ['planner']);
  const fake = {
    authenticated,
    roles,
    hasAppRole: computed(() => roles().length > 0),
    userId: signal(authenticated() ? 'planner-id' : ''),
    username: signal('planner.demo'),
    email: signal('planner@planit.demo'),
    fullName: signal('Planner Demo'),
    hasRole: (role: AppRole) => roles().includes(role),
    login: vi.fn(() => Promise.resolve()),
    register: vi.fn(() => Promise.resolve()),
    logout: vi.fn(() => Promise.resolve()),
    token: vi.fn(() => Promise.resolve(authenticated() ? (options.token ?? 'test-token') : undefined)),
  };
  return fake as unknown as AuthService & typeof fake;
}
