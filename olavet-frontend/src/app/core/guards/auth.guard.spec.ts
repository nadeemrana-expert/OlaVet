import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { authGuard, guestGuard, ownPageGuard, roleGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';
import { AuthResponse } from '../models';

const signIn = (roles: string[], ids: Partial<AuthResponse> = {}) => {
  TestBed.inject(AuthService).login({ email: 'a@b.test', password: 'x' }).subscribe();
  TestBed.inject(HttpTestingController)
    .expectOne('/api/auth/login')
    .flush({ accessToken: 't', roles, permissions: [], ...ids } as Partial<AuthResponse>);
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

  describe('ownPageGuard', () => {
    const visit = (section: 'vets' | 'labs' | 'stores', id?: string) => {
      const route = { paramMap: convertToParamMap(id ? { id } : {}) } as ActivatedRouteSnapshot;
      const result = TestBed.runInInjectionContext(() =>
        ownPageGuard(section)(route, { url: '' } as RouterStateSnapshot),
      );
      return result === true ? true : TestBed.inject(Router).serializeUrl(result as UrlTree);
    };

    it("leads a vet from the directory or a colleague's page to their own", () => {
      signIn(['Vet'], { vetId: 4 });

      expect(visit('vets')).toBe('/vets/4');
      expect(visit('vets', '9')).toBe('/vets/4');
      expect(visit('vets', '4')).toBe(true);
    });

    it('sends staff without a linked profile to the dashboard', () => {
      signIn(['LabTechnician'], { labId: null });

      expect(visit('labs')).toBe('/dashboard');
    });

    it('lets owners and admins browse', () => {
      signIn(['PetOwner'], { petOwnerId: 1 });
      expect(visit('stores')).toBe(true);
      signIn(['Admin']);
      expect(visit('vets', '9')).toBe(true);
    });
  });
});
