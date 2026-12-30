import { Routes } from '@angular/router';

export const reviewsRoutes: Routes = [
  {
    path: '',
    title: 'Reviews',
    loadComponent: () =>
      import('./review-list/review-list.component').then((m) => m.ReviewListComponent),
  },
];
