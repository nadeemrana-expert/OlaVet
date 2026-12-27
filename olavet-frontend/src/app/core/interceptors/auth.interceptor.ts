import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

/** Auth endpoints authenticate with the body or the refresh cookie, never with the bearer token. */
const isAuthEndpoint = (req: HttpRequest<unknown>) =>
  /\/auth\/(login|register|refresh-token|logout)$/.test(req.url);

const withToken = (req: HttpRequest<unknown>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

/**
 * Attaches the in-memory access token. When the API answers 401 (usually an expired access token), it refreshes
 * once, using the shared in-flight refresh, and retries the original request. If the refresh fails too, the
 * session is over: the user is sent to the login page.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);

  if (isAuthEndpoint(req)) {
    return next(req);
  }

  return next(withToken(req, auth.accessToken)).pipe(
    catchError((error: unknown) => {
      if (
        !(error instanceof HttpErrorResponse) ||
        error.status !== 401 ||
        !auth.isAuthenticated()
      ) {
        return throwError(() => error);
      }

      return auth.refresh().pipe(
        switchMap((session) => next(withToken(req, session.accessToken))),
        catchError((refreshError: unknown) => {
          auth.endSession();
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};
