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
    expect(Object.keys(localStorage)).toEqual([]);
  });

  it('shares one refresh request between concurrent callers', () => {
    const results: string[] = [];
    auth.refresh().subscribe((s) => results.push(s.accessToken));
    auth.refresh().subscribe((s) => results.push(s.accessToken));

    http.expectOne('/api/auth/refresh-token').flush(session('fresh')); // exactly one request

    expect(results).toEqual(['fresh', 'fresh']);
    expect(auth.isAuthenticated()).toBe(true);
  });

  it('restoreSession completes quietly when there is no valid cookie', () => {
    let completed = false;
    auth.restoreSession().subscribe({ complete: () => (completed = true) });

    http
      .expectOne('/api/auth/refresh-token')
      .flush({ title: 'Not signed in' }, { status: 401, statusText: 'Unauthorized' });

    expect(completed).toBe(true);
    expect(auth.isAuthenticated()).toBe(false);
  });
});
