import { Routes } from '@angular/router';
import { permissionGuard, roleGuard } from '../../core/guards/auth.guard';
import { Permissions, RoleNames } from '../../core/constants/permissions';
import { unsavedChangesGuard } from '../../shared/unsaved-changes';

export const vetsRoutes: Routes = [
  {
    path: '',
    title: 'Vets',
    loadComponent: () => import('./vet-list/vet-list.component').then((m) => m.VetListComponent),
  },
  {
    path: 'new',
    title: 'Add a vet',
    loadComponent: () => import('./vet-form/vet-form.component').then((m) => m.VetFormComponent),
    canActivate: [roleGuard(RoleNames.Admin)],
  },
  {
    path: ':id',
    title: 'Vet profile',
    loadComponent: () =>
      import('./vet-detail/vet-detail.component').then((m) => m.VetDetailComponent),
  },
  {
    // The vet themselves or an admin: `ownPageGuard` leads a vet from a colleague's page to their own.
    path: ':id/hours',
    title: 'Weekly hours',
    loadComponent: () => import('./vet-hours/vet-hours.component').then((m) => m.VetHoursComponent),
    canActivate: [permissionGuard(Permissions.VetsUpdate)],
    canDeactivate: [unsavedChangesGuard],
  },
  {
    path: ':id/edit',
    title: 'Vet details',
    loadComponent: () => import('./vet-form/vet-form.component').then((m) => m.VetFormComponent),
    canActivate: [roleGuard(RoleNames.Admin)],
  },
];
