import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/auth.guard';
import { Permissions } from '../../core/constants/permissions';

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
