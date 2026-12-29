import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/auth.guard';
import { Permissions } from '../../core/constants/permissions';

export const appointmentsRoutes: Routes = [
  {
    path: '',
    title: 'Appointments',
    loadComponent: () =>
      import('./appointment-list/appointment-list.component').then(
        (m) => m.AppointmentListComponent,
      ),
  },
  {
    path: 'new',
    title: 'Book an appointment',
    canActivate: [permissionGuard(Permissions.AppointmentsCreate)],
    loadComponent: () =>
      import('./appointment-form/appointment-form.component').then(
        (m) => m.AppointmentFormComponent,
      ),
  },
  {
    path: 'lab/:id',
    title: 'Appointment',
    data: { kind: 'lab' },
    loadComponent: () =>
      import('./appointment-detail/appointment-detail.component').then(
        (m) => m.AppointmentDetailComponent,
      ),
  },
  {
    path: ':id',
    title: 'Appointment',
    data: { kind: 'vet' },
    loadComponent: () =>
      import('./appointment-detail/appointment-detail.component').then(
        (m) => m.AppointmentDetailComponent,
      ),
  },
];
