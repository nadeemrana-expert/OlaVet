import { Routes } from '@angular/router';

export const staffRoutes: Routes = [
  {
    path: '',
    title: 'Staff accounts',
    loadComponent: () =>
      import('./staff-list/staff-list.component').then((m) => m.StaffListComponent),
  },
  {
    path: 'new',
    title: 'Add staff account',
    loadComponent: () =>
      import('./staff-form/staff-form.component').then((m) => m.StaffFormComponent),
  },
];
