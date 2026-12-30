import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, of, shareReplay, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { HANDLED_ERRORS } from '../interceptors/error.interceptor';
import { AuthResponse, ChangePasswordRequest, LoginRequest, RegisterRequest } from '../models';

/** A note that this browser has a session, so that only then the start waits for it. Not a credential. */
const HAS_SESSION = 'olavet_has_session';

/** Signing in, creating an account and changing the password say at the form what went wrong, so no toast does. */
const atTheForm = () =>
  new HttpContext().set(HANDLED_ERRORS, [0, 400, 401, 409, 429, 500, 502, 503, 504]);

/**
 * Session handling (see docs/auth.md):
 * - The access token lives only in memory, never in localStorage, so a script injected through an XSS bug
 *   can't read a long-lived credential, and closing the tab really ends it.
 * - The refresh token is an HttpOnly cookie the browser sends to /api/auth; this code never sees it.
 * - On page load, `restoreSession()` exchanges the cookie for a fresh access token.
 *
 * The session is a signal, so anything showing the user (header, sidebar, role checks in templates) updates
 * when they sign in or out; the app is zoneless and nothing else would re-render it.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly apiUrl = `${environment.apiUrl}/auth`;

  private readonly session = signal<AuthResponse | null>(null);

  /** The signed-in user, or null. */
  readonly currentUser = this.session.asReadonly();
  readonly isAuthenticated = computed(() => !!this.session()?.accessToken);
  readonly roles = computed(() => this.session()?.roles ?? []);

  /** The one refresh request in flight, shared by every caller, so a burst of 401s triggers a single refresh. */
  private refreshInFlight$: Observable<AuthResponse> | null = null;

  constructor() {
    // Earlier versions kept the token and user in localStorage; remove anything they left behind.
    localStorage.removeItem('olavet_access_token');
    localStorage.removeItem('olavet_user');
  }

  get accessToken(): string | null {
    return this.session()?.accessToken ?? null;
  }

  hasRole(role: string): boolean {
    return this.roles().includes(role);
  }

  hasPermission(permission: string): boolean {
    return this.session()?.permissions?.includes(permission) ?? false;
  }

  hasAnyPermission(...permissions: string[]): boolean {
    return permissions.some((p) => this.hasPermission(p));
  }

  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/login`, credentials, { context: atTheForm() })
      .pipe(tap((res) => this.startSession(res)));
  }

  register(data: RegisterRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/register`, data, { context: atTheForm() })
      .pipe(tap((res) => this.startSession(res)));
  }

  /**
   * Gets a new access token using the refresh-token cookie. Concurrent callers share one request: the
   * server rotates the cookie on every refresh, so parallel refreshes would race each other.
   */
  refresh(): Observable<AuthResponse> {
    this.refreshInFlight$ ??= this.http
      .post<AuthResponse>(`${this.apiUrl}/refresh-token`, null)
      .pipe(
        tap((res) => this.startSession(res)),
        catchError((error: HttpErrorResponse) => {
          this.session.set(null);
          // Refused: nothing to come back to. After any other failure the cookie may still be good.
          if (error.status === 401) localStorage.removeItem(HAS_SESSION);
          return throwError(() => error);
        }),
        finalize(() => (this.refreshInFlight$ = null)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    return this.refreshInFlight$;
  }

  /**
   * Called once at startup: signs the user back in if their refresh cookie is still valid. Never fails. The app
   * starts when it completes, and the API may first have to wake up (docs/deployment.md, "Cold starts"). So a
   * visitor without a session doesn't wait; the request only wakes the API while they fill in the form.
   */
  restoreSession(): Observable<void> {
    if (!localStorage.getItem(HAS_SESSION)) {
      const quietly = new HttpContext().set(HANDLED_ERRORS, [0, 502, 503, 504]);
      this.http
        .get(`${environment.apiUrl}/health`, { responseType: 'text', context: quietly })
        .subscribe({ error: () => undefined });
      return of(undefined);
    }
    return this.refresh().pipe(
      map(() => undefined),
      catchError(() => of(undefined)),
    );
  }

  changePassword(data: ChangePasswordRequest): Observable<void> {
    // The server revokes every session on a password change, this one included.
    return this.http
      .post<void>(`${this.apiUrl}/change-password`, data, { context: atTheForm() })
      .pipe(tap(() => this.endSession()));
  }

  getMe(): Observable<AuthResponse> {
    return this.http.get<AuthResponse>(`${this.apiUrl}/me`);
  }

  /** Revokes the refresh token on the server (the endpoint needs only the cookie), then clears local state. */
  logout(): void {
    this.http
      .post<void>(`${this.apiUrl}/logout`, null)
      .pipe(
        finalize(() => {
          localStorage.removeItem(HAS_SESSION);
          this.endSession();
        }),
      )
      .subscribe({ error: () => undefined });
  }

  /** Forget the session locally and go to the login page (e.g. after the session was revoked elsewhere). */
  endSession(): void {
    this.session.set(null);
    this.router.navigate(['/auth/login']);
  }

  private startSession(session: AuthResponse): void {
    this.session.set(session);
    localStorage.setItem(HAS_SESSION, 'yes');
  }
}
