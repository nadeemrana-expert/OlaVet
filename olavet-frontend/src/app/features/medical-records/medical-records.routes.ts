import { Routes } from '@angular/router';

export const medicalRecordsRoutes: Routes = [
  {
    path: '',
    title: 'Medical records',
    loadComponent: () =>
      import('./medical-records.component').then((m) => m.MedicalRecordsComponent),
  },
];
