import { Signal, computed, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, catchError, map, of, switchMap, tap } from 'rxjs';

export interface Loaded<T> {
  /** The latest answer. It stays while the next one loads, so a list doesn't blink when a filter changes. */
  readonly value: Signal<T | undefined>;
  readonly loading: Signal<boolean>;
  /** The last request failed (the error interceptor has already said so in a toast). */
  readonly failed: Signal<boolean>;
  reload(): void;
}

/**
 * Loads data for a query made of signals, and again whenever one of them changes. Only the answer to the latest
 * query counts: a slow answer to an older one is dropped. Call it from a constructor or a field initializer.
 *
 *   protected readonly pets = load(() => ({ page: this.page() }), (query) => this.petService.getAll(query));
 *   protected readonly types = load(() => this.catalogue.getMedicineTypes()); // once, no query
 */
export function load<T>(fetch: () => Observable<T>): Loaded<T>;
export function load<Q, T>(query: () => Q, fetch: (query: Q) => Observable<T>): Loaded<T>;
export function load<T>(
  first: () => unknown,
  second?: (query: unknown) => Observable<T>,
): Loaded<T> {
  const query = second ? first : () => undefined;
  const fetch = second ?? (first as () => Observable<T>);
  const value = signal<T | undefined>(undefined);
  const loading = signal(true);
  const failed = signal(false);
  const attempt = signal(0);

  toObservable(computed(() => ({ attempt: attempt(), query: query() })))
    .pipe(
      tap(() => loading.set(true)),
      switchMap(({ query }) =>
        fetch(query).pipe(
          map((answer) => ({ answer, failed: false })),
          catchError(() => of({ answer: undefined, failed: true })),
        ),
      ),
      takeUntilDestroyed(),
    )
    .subscribe((result) => {
      value.set(result.answer);
      failed.set(result.failed);
      loading.set(false);
    });

  return {
    value: value.asReadonly(),
    loading: loading.asReadonly(),
    failed: failed.asReadonly(),
    reload: () => attempt.update((n) => n + 1),
  };
}
