import { Routes } from '@angular/router';

const medicineForm = () =>
  import('./medicine-form/medicine-form.component').then((m) => m.MedicineFormComponent);
const labTestForm = () =>
  import('./lab-test-form/lab-test-form.component').then((m) => m.LabTestFormComponent);
const list = () =>
  import('./catalogue-list/catalogue-list.component').then((m) => m.CatalogueListComponent);

export const catalogueRoutes: Routes = [
  { path: '', redirectTo: 'medicines', pathMatch: 'full' },
  { path: 'medicines', data: { kind: 'medicines' }, loadComponent: list },
  { path: 'medicines/new', loadComponent: medicineForm },
  { path: 'medicines/:id', loadComponent: medicineForm },
  { path: 'lab-tests', data: { kind: 'lab-tests' }, loadComponent: list },
  { path: 'lab-tests/new', loadComponent: labTestForm },
  { path: 'lab-tests/:id', loadComponent: labTestForm },
];
