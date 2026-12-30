import { HttpParams } from '@angular/common/http';

/** A query string from an object, leaving out whatever isn't set. */
export function queryParams(query: object): HttpParams {
  const set = Object.entries(query).filter(([, value]) => value != null && value !== '');
  return new HttpParams({ fromObject: Object.fromEntries(set) });
}
