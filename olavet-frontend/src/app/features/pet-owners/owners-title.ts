import { inject } from '@angular/core';
import { RoleNames } from '../../core/constants/permissions';
import { AuthService } from '../../core/services/auth.service';

/** What the reader's menu calls them. Needs an injection context: a field initializer, or a route's title. */
export const ownersTitle = (): string =>
  inject(AuthService).hasRole(RoleNames.Vet) ? 'Clients' : 'Pet owners';
