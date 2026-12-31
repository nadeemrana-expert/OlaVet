import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { NotificationService } from '../services/notification.service';

/**
 * What we read of the API's error body: RFC 9457 problem details (application/problem+json).
 * Validation failures have `errors`, keyed by field name.
 */
interface ProblemDetails {
  detail?: string;
  errors?: Record<string, string[]>;
}

const FAILED = "That didn't work";

/** What the API says went wrong, in its own sentence; undefined when it gave no reason. */
export function reasonOf(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null) return undefined;
  const { errors, detail } = body as ProblemDetails;
  const reason = (errors && Object.values(errors).flat().join(' ')) || detail;
  return reason?.replaceAll(/\bRs (?=\d)/g, 'Rs\u00a0'); // an amount stays on one line, as in formatMoney
}

/**
 * Statuses the caller explains itself, so no toast is shown for them. For example, booking a time someone else has
 * just taken answers 409, and the form says so beside the times:
 * `http.post(url, body, { context: new HttpContext().set(HANDLED_ERRORS, [409]) })`.
 */
export const HANDLED_ERRORS = new HttpContextToken<readonly number[]>(() => []);

/** For a page that has a place for every reason, such as the row that wasn't saved. */
export const ALL_ERRORS = [0, 400, 403, 404, 409, 422, 429, 500, 502, 503, 504];

/** Says in a toast why a request failed, unless the page does it: `HANDLED_ERRORS`, or a page whose subject is gone. */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notify = inject(NotificationService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const { status } = error;
      const reason = reasonOf(error.error);
      const loadsPage = req.method === 'GET' && req.responseType === 'json';

      if (req.context.get(HANDLED_ERRORS).includes(status) || (status === 404 && loadsPage)) {
        return throwError(() => error); // `load()` knows, and `<app-load-state>` shows it
      }

      switch (status) {
        case 401:
          break; // the auth interceptor refreshes the session or ends it
        case 0:
          notify.error('No connection', "OlaVet can't be reached. Check your internet connection.");
          break;
        case 400:
        case 409:
        case 422:
          notify.warning(FAILED, reason ?? 'Check what you entered and try again.');
          break;
        case 403:
          notify.warning(FAILED, reason ?? "Your account isn't allowed to do this.");
          break;
        case 404:
          notify.warning(FAILED, reason ?? "It isn't there any more.");
          break;
        case 429:
          notify.warning('Too many tries', 'Wait a few minutes, then try again.');
          break;
        default:
          notify.error('Something went wrong on our side', 'Try again in a minute.');
      }

      return throwError(() => error);
    }),
  );
};
