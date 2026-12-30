import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/auth.guard';
import { Permissions } from '../../core/constants/permissions';
import { unsavedChangesGuard } from '../../shared/unsaved-changes';

export const storesRoutes: Routes = [
  {
    path: '',
    title: 'Pharmacies',
    loadComponent: () =>
      import('./store-list/store-list.component').then((m) => m.StoreListComponent),
  },
  {
    path: ':id',
    title: 'Pharmacy',
    canDeactivate: [unsavedChangesGuard], // staff edit the stock here
    loadComponent: () =>
      import('./store-detail/store-detail.component').then((m) => m.StoreDetailComponent),
  },
  {
    path: ':id/order',
    title: 'Order medicine',
    canActivate: [permissionGuard(Permissions.OrdersCreate)],
    loadComponent: () =>
      import('./order-form/order-form.component').then((m) => m.OrderFormComponent),
  },
];
