import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/auth.guard';
import { Permissions } from '../../core/constants/permissions';

// The form routes are guarded by the permission the API checks, not by role: owners may edit their pets,
// vets may only read them.
export const petsRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pet-list/pet-list.component').then((m) => m.PetListComponent),
  },
  {
    path: 'new',
    loadComponent: () => import('./pet-form/pet-form.component').then((m) => m.PetFormComponent),
    canActivate: [permissionGuard(Permissions.PetsCreate)],
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./pet-detail/pet-detail.component').then((m) => m.PetDetailComponent),
  },
  {
    path: ':id/edit',
    loadComponent: () => import('./pet-form/pet-form.component').then((m) => m.PetFormComponent),
    canActivate: [permissionGuard(Permissions.PetsUpdate)],
  },
];
