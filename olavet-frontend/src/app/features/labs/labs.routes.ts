import { Routes } from '@angular/router';

export const labsRoutes: Routes = [
  {
    path: '',
    title: 'Labs',
    loadComponent: () => import('./lab-list/lab-list.component').then((m) => m.LabListComponent),
  },
  {
    path: ':id',
    title: 'Lab',
    loadComponent: () =>
      import('./lab-detail/lab-detail.component').then((m) => m.LabDetailComponent),
  },
];
