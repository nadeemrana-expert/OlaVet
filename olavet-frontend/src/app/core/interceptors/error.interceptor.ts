import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { NotificationService } from '../services/notification.service';

/**
 * Error body returned by the API: RFC 9457 problem details (application/problem+json).
 * Validation failures add `errors`, keyed by field name.
 */
interface ProblemDetails {
  title?: string;
  detail?: string;
  status?: number;
  errors?: Record<string, string[]>;
  traceId?: string;
}

/** Turns an error body into one readable sentence, preferring the most specific text available. */
function describe(body: unknown): string {
  if (typeof body !== 'object' || body === null) {
    return 'An unexpected error occurred';
  }
  const problem = body as ProblemDetails & { error?: string; message?: string };
  const fieldErrors = problem.errors ? Object.values(problem.errors).flat() : [];
  if (fieldErrors.length > 0) {
    return fieldErrors.join(' ');
  }
  // `message` / `error`: older endpoints that don't return problem details yet.
  return (
    problem.detail ||
    problem.message ||
    problem.error ||
    problem.title ||
    'An unexpected error occurred'
  );
}

/** Global HTTP error handler — shows toast notifications */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notify = inject(NotificationService);

  return next(req).pipe(
    catchError((error) => {
      const status = error.status;
      const message = describe(error.error);

      switch (status) {
        case 0:
          notify.error('Network Error', 'Unable to connect to the server.');
          break;
        case 400:
          notify.warning('Bad Request', message);
          break;
        case 403:
          notify.error('Forbidden', 'You do not have permission to perform this action.');
          break;
        case 404:
          notify.warning('Not Found', message);
          break;
        case 409:
          notify.warning('Conflict', message);
          break;
        case 422:
          notify.warning('Not Allowed', message);
          break;
        case 429:
          notify.warning('Rate Limited', 'Too many requests. Please wait and try again.');
          break;
        case 500:
          notify.error('Server Error', 'Something went wrong on the server.');
          break;
        default:
          if (status !== 401) {
            notify.error('Error', message);
          }
      }

      return throwError(() => error);
    }),
  );
};
