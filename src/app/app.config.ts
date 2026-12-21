import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  TitleStrategy,
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
} from '@angular/router';
import { authInterceptor } from '@core/auth/auth.interceptor';
import { provideAuth } from '@core/auth/provide-auth';
import { errorInterceptor } from '@core/http/error.interceptor';
import { PageTitleStrategy } from '@core/layout/page-title.strategy';
import { mockBackendInterceptor } from '@core/mock/mock-backend.interceptor';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(), // route params, query params and data arrive as inputs
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
    ),
    { provide: TitleStrategy, useClass: PageTitleStrategy },
    provideHttpClient(
      withFetch(),
      // order matters: add the token, map errors, then (mock mode only) answer instead of the network
      withInterceptors([authInterceptor, errorInterceptor, mockBackendInterceptor]),
    ),
    provideAuth(),
  ],
};
