import {
  ApplicationConfig,
  DEFAULT_CURRENCY_CODE,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import {
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { provideCharts, withDefaultRegisterables } from 'ng2-charts';

import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { errorInterceptor } from './core/interceptors/error.interceptor';
import { AuthService } from './core/services/auth.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    provideCharts(withDefaultRegisterables()),
    // Fees, prices and wallets are Pakistani rupees; without this the currency pipe shows US dollars.
    { provide: DEFAULT_CURRENCY_CODE, useValue: 'PKR' },
    // Before the first route is resolved, try to restore the session from the refresh cookie, so guards see
    // a signed-in user after a page reload. Always completes, signed in or not.
    provideAppInitializer(() => inject(AuthService).restoreSession()),
  ],
};
