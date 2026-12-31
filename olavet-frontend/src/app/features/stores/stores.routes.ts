import { Routes } from '@angular/router';
import { roleGuard } from '../../core/guards/auth.guard';
import { RoleNames } from '../../core/constants/permissions';
import { unsavedChangesGuard } from '../../shared/unsaved-changes';

export const storesRoutes: Routes = [
  {
    path: '',
    title: 'Pharmacies',
    loadComponent: () =>
      import('./store-list/store-list.component').then((m) => m.StoreListComponent),
  },
  {
    path: 'new',
    title: 'Add a pharmacy',
    canActivate: [roleGuard(RoleNames.Admin)],
    loadComponent: () =>
      import('./store-form/store-form.component').then((m) => m.StoreFormComponent),
  },
  {
    path: ':id/edit',
    title: 'Pharmacy details',
    canActivate: [roleGuard(RoleNames.Admin)],
    loadComponent: () =>
      import('./store-form/store-form.component').then((m) => m.StoreFormComponent),
  },
  {
    path: ':id',
    title: 'Pharmacy',
    canDeactivate: [unsavedChangesGuard], // staff edit the stock here
    loadComponent: () =>
      import('./store-detail/store-detail.component').then((m) => m.StoreDetailComponent),
  },
  { path: ':id/order', redirectTo: ':id' }, // the pharmacy's page is the shop
];
