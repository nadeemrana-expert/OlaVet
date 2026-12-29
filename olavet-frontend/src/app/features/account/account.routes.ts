import { Routes } from '@angular/router';

export const accountRoutes: Routes = [
  {
    path: 'password',
    title: 'Change password',
    loadComponent: () =>
      import('./change-password.component').then((m) => m.ChangePasswordComponent),
  },
];
