import { Signal, linkedSignal } from '@angular/core';
import { PagedResult } from '../core/models';
import { Loaded } from './load';

/** What fits on one screen is read faster than it is searched. */
const ONE_SCREEN = 8;

/**
 * Whether a list is long enough for a search box and filters. Once they are there they stay, however little they leave
 * of the list. Call it from a field initializer.
 */
export function isLong(list: Loaded<PagedResult<unknown>>, filtered: () => boolean) {
  const long: Signal<boolean> = linkedSignal<boolean, boolean>({
    source: () => filtered() || (list.value()?.totalCount ?? 0) > ONE_SCREEN,
    computation: (needed, before) => needed || !!before?.value,
  });
  return long;
}

/** Results the API gives all at once, for a list that has pages. */
export const onOnePage = <T>(items: T[]): PagedResult<T> => ({
  items,
  totalCount: items.length,
  page: 1,
  pageSize: items.length,
  totalPages: 1,
  hasPrevious: false,
  hasNext: false,
});
