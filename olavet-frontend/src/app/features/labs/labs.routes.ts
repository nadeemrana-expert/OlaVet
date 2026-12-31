import { Routes } from '@angular/router';
import { roleGuard } from '../../core/guards/auth.guard';
import { RoleNames } from '../../core/constants/permissions';
import { unsavedChangesGuard } from '../../shared/unsaved-changes';

export const labsRoutes: Routes = [
  {
    path: '',
    title: 'Labs',
    loadComponent: () => import('./lab-list/lab-list.component').then((m) => m.LabListComponent),
  },
  {
    path: 'new',
    title: 'Add a lab',
    canActivate: [roleGuard(RoleNames.Admin)],
    loadComponent: () => import('./lab-form/lab-form.component').then((m) => m.LabFormComponent),
  },
  {
    path: ':id/edit',
    title: 'Lab details',
    canActivate: [roleGuard(RoleNames.Admin)],
    loadComponent: () => import('./lab-form/lab-form.component').then((m) => m.LabFormComponent),
  },
  {
    path: ':id',
    title: 'Lab',
    canDeactivate: [unsavedChangesGuard], // staff edit the tests here
    loadComponent: () =>
      import('./lab-detail/lab-detail.component').then((m) => m.LabDetailComponent),
  },
];
