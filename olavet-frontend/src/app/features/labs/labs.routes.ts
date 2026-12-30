import { Routes } from '@angular/router';
import { unsavedChangesGuard } from '../../shared/unsaved-changes';

export const labsRoutes: Routes = [
  {
    path: '',
    title: 'Labs',
    loadComponent: () => import('./lab-list/lab-list.component').then((m) => m.LabListComponent),
  },
  {
    path: ':id',
    title: 'Lab',
    canDeactivate: [unsavedChangesGuard], // staff edit the tests here
    loadComponent: () =>
      import('./lab-detail/lab-detail.component').then((m) => m.LabDetailComponent),
  },
];
