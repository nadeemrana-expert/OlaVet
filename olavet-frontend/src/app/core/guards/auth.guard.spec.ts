import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';
import { AuthResponse } from '../models';

const signIn = (roles: string[]) => {
  TestBed.inject(AuthService).login({ email: 'a@b.test', password: 'x' }).subscribe();
  TestBed.inject(HttpTestingController)
    .expectOne('/api/auth/login')
    .flush({ accessToken: 't', roles, permissions: [] } as Partial<AuthResponse>);
};

const run = (guard: typeof authGuard, url = '/pets/7') =>
  TestBed.runInInjectionContext(() =>
    guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
  );

describe('route guards', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  it('sends a signed-out user to login with the page they were opening as returnUrl', () => {
    const result = run(authGuard, '/pets/7');

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe(
      '/auth/login?returnUrl=%2Fpets%2F7',
    );
  });

  it('lets a signed-in user through, and keeps them off the login page', () => {
    signIn(['PetOwner']);

    expect(run(authGuard)).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(run(guestGuard) as UrlTree)).toBe('/dashboard');
  });

  it('checks the role', () => {
    signIn(['PetOwner']);

    expect(run(roleGuard('Admin', 'PetOwner'))).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(run(roleGuard('Admin')) as UrlTree)).toBe(
      '/dashboard',
    );
  });
});
