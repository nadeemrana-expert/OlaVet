import { Signal, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';

type Filters = Record<string, string | number>;

export interface UrlFilters<F extends Filters> {
  readonly value: Signal<F>;
  /** Changes some of them. Anything but `page` itself also goes back to the first page. */
  set(change: Partial<F>): void;
}

/**
 * A list's filters, kept in the address: Back from a detail page finds the list as it was, and other pages can link
 * to a filtered one ("/appointments?status=Pending"). Defaults are left out of the address; their type (string or
 * number) decides how a value is read. Call it from a field initializer.
 */
export function urlFilters<F extends Filters>(defaults: F): UrlFilters<F> {
  const route = inject(ActivatedRoute);
  const router = inject(Router);
  const params = toSignal(route.queryParamMap, { requireSync: true });

  const value = computed(
    () =>
      Object.fromEntries(
        Object.entries(defaults).map(([key, fallback]) => {
          const given = params().get(key);
          if (given === null) return [key, fallback];
          return [key, typeof fallback === 'number' ? Number(given) || fallback : given];
        }),
      ) as F,
  );

  return {
    value,
    set(change) {
      const next: Filters = { ...value(), ...('page' in defaults ? { page: 1 } : {}), ...change };
      void router.navigate([], {
        relativeTo: route,
        queryParams: Object.fromEntries(
          Object.entries(next).map(([key, v]) => [key, v === defaults[key] ? null : v]),
        ),
        queryParamsHandling: 'merge',
        replaceUrl: true, // so Back leaves the list instead of undoing filters one by one
      });
    },
  };
}
