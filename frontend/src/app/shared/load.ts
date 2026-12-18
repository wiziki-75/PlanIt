import { HttpErrorResponse } from '@angular/common/http';
import { Signal, signal } from '@angular/core';
import { Observable } from 'rxjs';

export interface LoadState<T> {
  data: Signal<T | undefined>;
  loading: Signal<boolean>;
  failed: Signal<boolean>;
}

/**
 * Charge une donnée de l'API et expose son état sous forme de signaux.
 * L'erreur est déjà notifiée par l'intercepteur : ici on ne fait que la marquer.
 */
export function load<T>(source: Observable<T>): LoadState<T> {
  const data = signal<T | undefined>(undefined);
  const loading = signal(true);
  const failed = signal(false);
  source.subscribe({
    next: (value) => data.set(value),
    error: (error: unknown) => {
      failed.set(true);
      loading.set(false);
      if (!(error instanceof HttpErrorResponse)) {
        throw error;
      }
    },
    complete: () => loading.set(false),
  });
  return { data: data.asReadonly(), loading: loading.asReadonly(), failed: failed.asReadonly() };
}
