import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/auth.guard';
import { Permissions } from '../../core/constants/permissions';
import { unsavedChangesGuard } from '../../shared/unsaved-changes';

export const appointmentsRoutes: Routes = [
  {
    path: '',
    title: 'Visits',
    loadComponent: () =>
      import('./appointment-list/appointment-list.component').then(
        (m) => m.AppointmentListComponent,
      ),
  },
  {
    path: 'new',
    title: 'Book a visit',
    canActivate: [permissionGuard(Permissions.AppointmentsCreate)],
    loadComponent: () =>
      import('./appointment-form/appointment-form.component').then(
        (m) => m.AppointmentFormComponent,
      ),
  },
  {
    path: 'lab/:id',
    title: 'Visit',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () =>
      import('./appointment-detail/appointment-detail.component').then(
        (m) => m.AppointmentDetailComponent,
      ),
  },
  {
    path: ':id',
    title: 'Visit',
    loadComponent: () =>
      import('./appointment-detail/appointment-detail.component').then(
        (m) => m.AppointmentDetailComponent,
      ),
  },
];
