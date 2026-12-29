import { Routes } from '@angular/router';
import { permissionGuard, roleGuard } from '../../core/guards/auth.guard';
import { Permissions, RoleNames } from '../../core/constants/permissions';

export const vetsRoutes: Routes = [
  {
    path: '',
    title: 'Vets',
    loadComponent: () => import('./vet-list/vet-list.component').then((m) => m.VetListComponent),
  },
  {
    path: 'new',
    title: 'Vet details',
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
    // The vet themselves or an admin (the API checks which vet; the page says so to anyone else).
    path: ':id/hours',
    title: 'Weekly hours',
    loadComponent: () => import('./vet-hours/vet-hours.component').then((m) => m.VetHoursComponent),
    canActivate: [permissionGuard(Permissions.VetsUpdate)],
  },
  {
    path: ':id/edit',
    title: 'Vet details',
    loadComponent: () => import('./vet-form/vet-form.component').then((m) => m.VetFormComponent),
    canActivate: [roleGuard(RoleNames.Admin)],
  },
];
