import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { RoleNames } from '../constants/permissions';

// Guards return a UrlTree to redirect, rather than calling navigate() and returning false: the router then
// cancels the original navigation and starts the redirect as one step.

/** Sends signed-out users to the login page, remembering where they were going. */
export const authGuard: CanActivateFn = (_route, state) => {
  if (inject(AuthService).isAuthenticated()) {
    return true;
  }
  // `state.url` is the page being opened; router.routerState would still be the previous page.
  return inject(Router).createUrlTree(['/auth/login'], { queryParams: { returnUrl: state.url } });
};

/** Keeps signed-in users off the login and register pages. */
export const guestGuard: CanActivateFn = () =>
  inject(AuthService).isAuthenticated() ? inject(Router).createUrlTree(['/dashboard']) : true;

/** Requires one of the given roles. */
export function roleGuard(...roles: string[]): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    return auth.isAuthenticated() && roles.some((r) => auth.hasRole(r))
      ? true
      : inject(Router).createUrlTree(['/dashboard']);
  };
}

/** Requires one of the given permissions. */
export function permissionGuard(...permissions: string[]): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    return auth.isAuthenticated() && auth.hasAnyPermission(...permissions)
      ? true
      : inject(Router).createUrlTree(['/dashboard']);
  };
}

const OWN_PAGES = {
  vets: { role: RoleNames.Vet, id: 'vetId' },
  labs: { role: RoleNames.LabTechnician, id: 'labId' },
  stores: { role: RoleNames.StoreManager, id: 'storeId' },
} as const;

/**
 * Keeps a vet, lab technician or pharmacy manager on their own page: the list of everyone, or a colleague's page,
 * leads to theirs. Admins and pet owners browse freely. This is about relevance; profiles themselves are public
 * to signed-in users.
 */
export function ownPageGuard(section: keyof typeof OWN_PAGES): CanActivateChildFn {
  return (route) => {
    const auth = inject(AuthService);
    const { role, id } = OWN_PAGES[section];
    if (!auth.hasRole(role) || auth.hasRole(RoleNames.Admin)) {
      return true;
    }
    const ownId = auth.currentUser()?.[id];
    if (ownId == null) {
      return inject(Router).createUrlTree(['/dashboard']);
    }
    return Number(route.paramMap.get('id')) === ownId
      ? true
      : inject(Router).createUrlTree(['/', section, ownId]);
  };
}
