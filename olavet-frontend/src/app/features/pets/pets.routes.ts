import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/auth.guard';
import { Permissions } from '../../core/constants/permissions';
import { unsavedChangesGuard } from '../../shared/unsaved-changes';

// The form routes are guarded by the permission the API checks, not by role: owners may edit their pets,
// vets may only read them.
export const petsRoutes: Routes = [
  {
    path: '',
    title: 'Pets',
    loadComponent: () => import('./pet-list/pet-list.component').then((m) => m.PetListComponent),
  },
  {
    path: 'new',
    title: 'Add a pet',
    loadComponent: () => import('./pet-form/pet-form.component').then((m) => m.PetFormComponent),
    canActivate: [permissionGuard(Permissions.PetsCreate)],
  },
  {
    path: ':id',
    title: 'Pet',
    loadComponent: () =>
      import('./pet-detail/pet-detail.component').then((m) => m.PetDetailComponent),
    canDeactivate: [unsavedChangesGuard], // a medical record is written there
  },
  {
    path: ':id/edit',
    title: 'Edit a pet',
    loadComponent: () => import('./pet-form/pet-form.component').then((m) => m.PetFormComponent),
    canActivate: [permissionGuard(Permissions.PetsUpdate)],
  },
];
