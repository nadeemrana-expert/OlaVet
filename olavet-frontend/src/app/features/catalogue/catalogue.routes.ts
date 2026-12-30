import { Routes } from '@angular/router';

const list = () =>
  import('./catalogue-list/catalogue-list.component').then((m) => m.CatalogueListComponent);
const medicineForm = () =>
  import('./medicine-form/medicine-form.component').then((m) => m.MedicineFormComponent);
const labTestForm = () =>
  import('./lab-test-form/lab-test-form.component').then((m) => m.LabTestFormComponent);

export const catalogueRoutes: Routes = [
  { path: '', redirectTo: 'medicines', pathMatch: 'full' },
  { path: 'medicines', title: 'Medicines', loadComponent: list },
  { path: 'medicines/new', title: 'Add a medicine', loadComponent: medicineForm },
  { path: 'medicines/:id', title: 'Medicine', loadComponent: medicineForm },
  { path: 'lab-tests', title: 'Lab tests', loadComponent: list },
  { path: 'lab-tests/new', title: 'Add a lab test', loadComponent: labTestForm },
  { path: 'lab-tests/:id', title: 'Lab test', loadComponent: labTestForm },
];
