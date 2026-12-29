import { Routes } from '@angular/router';

export const walletRoutes: Routes = [
  {
    path: '',
    title: 'Wallet',
    loadComponent: () => import('./wallet.component').then((m) => m.WalletComponent),
  },
];
