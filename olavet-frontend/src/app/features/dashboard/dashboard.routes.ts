import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { RoleNames } from '../../core/constants/permissions';

const isRole = (role: string) => () => inject(AuthService).hasRole(role);

/** Everyone's home page is their own: the first route that matches the role, and only that one is downloaded. */
export const dashboardRoutes: Routes = [
  {
    path: '',
    title: 'Overview',
    canMatch: [isRole(RoleNames.Admin)],
    loadComponent: () =>
      import('./admin-home/admin-home.component').then((m) => m.AdminHomeComponent),
  },
  {
    path: '',
    title: 'Today',
    canMatch: [isRole(RoleNames.Vet)],
    loadComponent: () => import('./vet-home/vet-home.component').then((m) => m.VetHomeComponent),
  },
  {
    path: '',
    title: 'Today',
    canMatch: [isRole(RoleNames.LabTechnician)],
    loadComponent: () => import('./lab-home/lab-home.component').then((m) => m.LabHomeComponent),
  },
  {
    path: '',
    title: 'Today',
    canMatch: [isRole(RoleNames.StoreManager)],
    loadComponent: () =>
      import('./store-home/store-home.component').then((m) => m.StoreHomeComponent),
  },
  {
    // Pet owners. Also what a signed-out visitor's address matches, until the guard sends them to sign in.
    path: '',
    title: 'Home',
    loadComponent: () =>
      import('./owner-home/owner-home.component').then((m) => m.OwnerHomeComponent),
  },
];
