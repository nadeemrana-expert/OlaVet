import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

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
