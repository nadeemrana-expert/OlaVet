import { Routes } from '@angular/router';
import {
  authGuard,
  guestGuard,
  ownPageGuard,
  permissionGuard,
  roleGuard,
} from './core/guards/auth.guard';
import { ShellComponent } from './layout/shell/shell.component';
import { Permissions, RoleNames } from './core/constants/permissions';

export const routes: Routes = [
  // ── Public / Guest routes ──────────────────────────
  {
    path: 'auth',
    canActivate: [guestGuard],
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },

  // ── Authenticated routes inside the shell layout ───
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadChildren: () =>
          import('./features/dashboard/dashboard.routes').then((m) => m.dashboardRoutes),
      },
      {
        path: 'pets',
        canActivate: [roleGuard(RoleNames.Admin, RoleNames.Vet, RoleNames.PetOwner)],
        loadChildren: () => import('./features/pets/pets.routes').then((m) => m.petsRoutes),
      },
      {
        path: 'appointments',
        canActivate: [
          roleGuard(RoleNames.Admin, RoleNames.Vet, RoleNames.PetOwner, RoleNames.LabTechnician),
        ],
        loadChildren: () =>
          import('./features/appointments/appointments.routes').then((m) => m.appointmentsRoutes),
      },
      {
        path: 'vets',
        // A vet gets their own profile and weekly hours, not the directory.
        canActivate: [roleGuard(RoleNames.Admin, RoleNames.PetOwner, RoleNames.Vet)],
        canActivateChild: [ownPageGuard('vets')],
        loadChildren: () => import('./features/vets/vets.routes').then((m) => m.vetsRoutes),
      },
      {
        path: 'pet-owners',
        canActivate: [roleGuard(RoleNames.Admin, RoleNames.Vet)],
        loadChildren: () =>
          import('./features/pet-owners/pet-owners.routes').then((m) => m.petOwnersRoutes),
      },
      {
        path: 'stores',
        canActivate: [roleGuard(RoleNames.Admin, RoleNames.PetOwner, RoleNames.StoreManager)],
        canActivateChild: [ownPageGuard('stores')],
        loadChildren: () => import('./features/stores/stores.routes').then((m) => m.storesRoutes),
      },
      {
        path: 'labs',
        canActivate: [roleGuard(RoleNames.Admin, RoleNames.PetOwner, RoleNames.LabTechnician)],
        canActivateChild: [ownPageGuard('labs')],
        loadChildren: () => import('./features/labs/labs.routes').then((m) => m.labsRoutes),
      },
      {
        // Open to every role: the API returns the reviews that concern the user.
        path: 'reviews',
        loadChildren: () =>
          import('./features/reviews/reviews.routes').then((m) => m.reviewsRoutes),
      },
      {
        path: 'orders',
        canActivate: [roleGuard(RoleNames.Admin, RoleNames.PetOwner, RoleNames.StoreManager)],
        loadChildren: () => import('./features/orders/orders.routes').then((m) => m.ordersRoutes),
      },
      {
        path: 'catalogue',
        canActivate: [permissionGuard(Permissions.CatalogueManage)],
        loadChildren: () =>
          import('./features/catalogue/catalogue.routes').then((m) => m.catalogueRoutes),
      },
      {
        path: 'staff',
        canActivate: [permissionGuard(Permissions.AdminUserManagement)],
        loadChildren: () => import('./features/staff/staff.routes').then((m) => m.staffRoutes),
      },
      {
        path: 'account',
        loadChildren: () =>
          import('./features/account/account.routes').then((m) => m.accountRoutes),
      },
      {
        path: 'wallet',
        canActivate: [roleGuard(RoleNames.PetOwner)],
        loadChildren: () => import('./features/wallet/wallet.routes').then((m) => m.walletRoutes),
      },
      {
        path: 'medical-records',
        canActivate: [roleGuard(RoleNames.Admin, RoleNames.Vet, RoleNames.PetOwner)],
        loadChildren: () =>
          import('./features/medical-records/medical-records.routes').then(
            (m) => m.medicalRecordsRoutes,
          ),
      },
      {
        path: '**',
        title: 'Page not found',
        loadComponent: () =>
          import('./features/not-found/not-found.component').then((m) => m.NotFoundComponent),
      },
    ],
  },
];
