import { TestBed } from '@angular/core/testing';
import { Route, UrlSegment } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { dashboardRoutes } from './dashboard.routes';

describe('dashboardRoutes', () => {
  /** The first route whose guards let the role through, as the router picks it. */
  function homeOf(role: string): string | undefined {
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { hasRole: (r: string) => r === role } }],
    });
    const lets = (route: Route) =>
      TestBed.runInInjectionContext(() =>
        (route.canMatch ?? []).every((guard) =>
          (guard as (route: Route, segments: UrlSegment[]) => boolean)(route, []),
        ),
      );
    const load = dashboardRoutes.find(lets)?.loadComponent;
    TestBed.resetTestingModule();
    return /(\w+)-home\.component/.exec(String(load))?.[1] ?? String(load);
  }

  it('gives each role its own home, and anyone else a page rather than a loop', () => {
    const homes = ['Admin', 'Vet', 'LabTechnician', 'StoreManager', 'PetOwner', 'Unknown'].map(
      homeOf,
    );
    expect(new Set(homes.slice(0, 5)).size).toBe(5);
    expect(homes[5]).toBe(homes[4]);
  });
});
