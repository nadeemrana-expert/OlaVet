import { Routes } from '@angular/router';

export const ordersRoutes: Routes = [
  {
    path: '',
    title: 'Orders',
    loadComponent: () =>
      import('./order-list/order-list.component').then((m) => m.OrderListComponent),
  },
  {
    path: ':id',
    title: 'Order',
    loadComponent: () =>
      import('./order-detail/order-detail.component').then((m) => m.OrderDetailComponent),
  },
];
