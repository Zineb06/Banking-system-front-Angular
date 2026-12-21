import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { toApiError } from './api-error';
import { isApiRequest } from './api-url';

/**
 * Turns every failed API call into an ApiError, and ends the session on 401
 * (the gateway rejects missing or expired tokens before any service sees them).
 */
export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);

  return next(request).pipe(
    catchError((error: unknown) => {
      const apiError = toApiError(error);
      if (apiError.isUnauthorized && isApiRequest(request.url)) {
        auth.handleSessionExpired();
      }
      return throwError(() => apiError);
    }),
  );
};
