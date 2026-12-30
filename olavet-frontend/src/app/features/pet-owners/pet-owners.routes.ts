import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/auth.guard';
import { Permissions } from '../../core/constants/permissions';
import { ownersTitle } from './owners-title';

const form = () =>
  import('./pet-owner-form/pet-owner-form.component').then((m) => m.PetOwnerFormComponent);

export const petOwnersRoutes: Routes = [
  {
    path: '',
    title: ownersTitle,
    loadComponent: () =>
      import('./pet-owner-list/pet-owner-list.component').then((m) => m.PetOwnerListComponent),
  },
  {
    path: 'new',
    title: 'Add an owner',
    loadComponent: form,
    canActivate: [permissionGuard(Permissions.PetOwnersCreate)],
  },
  {
    path: ':id',
    title: ownersTitle,
    loadComponent: () =>
      import('./pet-owner-detail/pet-owner-detail.component').then(
        (m) => m.PetOwnerDetailComponent,
      ),
  },
  {
    path: ':id/edit',
    title: 'Edit owner',
    loadComponent: form,
    canActivate: [permissionGuard(Permissions.PetOwnersUpdate)],
  },
];
