import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/auth.guard';
import { Permissions } from '../../core/constants/permissions';

export const appointmentsRoutes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./appointment-list/appointment-list.component').then(
        (m) => m.AppointmentListComponent,
      ),
  },
  {
    path: 'new',
    canActivate: [permissionGuard(Permissions.AppointmentsCreate)],
    loadComponent: () =>
      import('./appointment-form/appointment-form.component').then(
        (m) => m.AppointmentFormComponent,
      ),
  },
  {
    path: 'lab/:id',
    data: { kind: 'lab' },
    loadComponent: () =>
      import('./appointment-detail/appointment-detail.component').then(
        (m) => m.AppointmentDetailComponent,
      ),
  },
  {
    path: ':id',
    data: { kind: 'vet' },
    loadComponent: () =>
      import('./appointment-detail/appointment-detail.component').then(
        (m) => m.AppointmentDetailComponent,
      ),
  },
];
