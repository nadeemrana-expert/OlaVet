import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { AuthResponse } from '../models';

const session = (token: string): AuthResponse => ({
  userId: 1,
  email: 'ann@example.test',
  firstName: 'Ann',
  lastName: 'Owner',
  accessToken: token,
  accessTokenExpiry: new Date(Date.now() + 15 * 60_000).toISOString(),
  roles: ['PetOwner'],
  permissions: ['pets.read'],
});

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('keeps the access token in memory, never in localStorage', () => {
    auth.login({ email: 'ann@example.test', password: 'x' }).subscribe();
    http.expectOne('/api/auth/login').flush(session('token-1'));

    expect(auth.accessToken).toBe('token-1');
    expect(JSON.stringify(localStorage)).not.toContain('token-1');
  });

  it('shares one refresh request between concurrent callers', () => {
    const results: string[] = [];
    auth.refresh().subscribe((s) => results.push(s.accessToken));
    auth.refresh().subscribe((s) => results.push(s.accessToken));

    http.expectOne('/api/auth/refresh-token').flush(session('fresh')); // exactly one request

    expect(results).toEqual(['fresh', 'fresh']);
    expect(auth.isAuthenticated()).toBe(true);
  });

  describe('restoreSession', () => {
    /** Starts the app again in the same browser. */
    const restart = () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
      });
      auth = TestBed.inject(AuthService);
      http = TestBed.inject(HttpTestingController);
      let started = false;
      auth.restoreSession().subscribe({ complete: () => (started = true) });
      return { started: () => started };
    };
    const signIn = () => {
      auth.login({ email: 'ann@example.test', password: 'x' }).subscribe();
      http.expectOne('/api/auth/login').flush(session('token-1'));
    };

    it("doesn't keep a visitor waiting, and wakes the API meanwhile", () => {
      const { started } = restart();

      expect(started()).toBe(true);
      http.expectOne('/api/health').error(new ProgressEvent('asleep'));
      expect(auth.isAuthenticated()).toBe(false);
    });

    it('waits for the session of someone who was signed in', () => {
      signIn();
      const { started } = restart();
      expect(started()).toBe(false);

      http.expectOne('/api/auth/refresh-token').flush(session('fresh'));
      expect(started()).toBe(true);
      expect(auth.accessToken).toBe('fresh');
    });

    it('waits no more once the server has ended the session', () => {
      signIn();
      let { started } = restart();
      http
        .expectOne('/api/auth/refresh-token')
        .flush({ title: 'Not signed in' }, { status: 401, statusText: 'Unauthorized' });
      expect(started()).toBe(true);
      expect(auth.isAuthenticated()).toBe(false);

      ({ started } = restart());
      expect(started()).toBe(true);
      http.expectOne('/api/health').flush('Healthy');
    });

    it('tries again next time when the API was only out of reach', () => {
      signIn();
      restart();
      http.expectOne('/api/auth/refresh-token').error(new ProgressEvent('offline'));

      restart();
      http.expectOne('/api/auth/refresh-token').flush(session('fresh'));
      expect(auth.isAuthenticated()).toBe(true);
    });

    it('forgets the session on signing out', () => {
      signIn();
      auth.logout();
      http.expectOne('/api/auth/logout').flush(null);

      expect(restart().started()).toBe(true);
      http.expectOne('/api/health').flush('Healthy');
    });
  });
});
