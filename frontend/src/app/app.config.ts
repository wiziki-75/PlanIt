import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import localeFr from '@angular/common/locales/fr';
import {
  ApplicationConfig,
  ErrorHandler,
  LOCALE_ID,
  isDevMode,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { profileMockInterceptor } from './core/api/mock/profile-mock.interceptor';
import { authInterceptor } from './core/auth/auth.interceptor';
import { GlobalErrorHandler } from './core/error/global-error-handler';
import { httpErrorInterceptor } from './core/error/http-error.interceptor';

registerLocaleData(localeFr);

/** Fausse API du profil tant que le backend n'est pas prêt (dev uniquement). Mettre à false pour appeler la vraie API. */
const USE_PROFILE_MOCK = true;

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(
      withInterceptors([
        authInterceptor,
        httpErrorInterceptor,
        ...(USE_PROFILE_MOCK && isDevMode() ? [profileMockInterceptor] : []),
      ]),
    ),
    { provide: ErrorHandler, useClass: GlobalErrorHandler },
    { provide: LOCALE_ID, useValue: 'fr-FR' },
  ],
};
