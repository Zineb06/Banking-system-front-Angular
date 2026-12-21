import {
  HttpErrorResponse,
  HttpEvent,
  HttpInterceptorFn,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, delay, dematerialize, materialize, of, throwError } from 'rxjs';
import { environment } from '@env/environment';
import {
  AccessTokenClaims,
  AuditSearchQuery,
  CreateAccountRequest,
  CreatePaymentRequest,
  Role,
  TransferRequest,
} from '@core/models/banking.models';
import { decodeJwt } from '../auth/jwt';
import { API_PREFIX, isApiRequest } from '../http/api-url';
import { MockCaller, MockDatabase } from './mock-database';
import { MockHttpError } from './mock-state';

type Handler = (context: RouteContext) => unknown;

interface RouteContext {
  request: HttpRequest<unknown>;
  caller: MockCaller;
  params: string[];
  db: MockDatabase;
}

interface Route {
  method: string;
  pattern: RegExp;
  /** Same rule as the service's SecurityConfig; undefined means any signed-in user. */
  roles?: Role[];
  handle: Handler;
  /** Plain-text responses, like PUT /block. */
  text?: boolean;
  status?: number;
}

/** The routes of the four services behind the gateway. */
const ROUTES: Route[] = [
  // account-service
  {
    method: 'POST',
    pattern: /^\/accounts$/,
    roles: ['CUSTOMER'],
    status: 201,
    handle: ({ db, request, caller }) =>
      db.createAccount(request.body as CreateAccountRequest, caller),
  },
  {
    method: 'GET',
    pattern: /^\/accounts\/mine$/,
    handle: ({ db, caller }) => db.myAccounts(caller),
  },
  {
    method: 'GET',
    pattern: /^\/accounts\/([^/]+)\/balance$/,
    handle: ({ db, caller, params }) => db.readableAccount(params[0], caller).balance,
  },
  {
    method: 'PUT',
    pattern: /^\/accounts\/([^/]+)\/block$/,
    roles: ['ADMIN'],
    text: true,
    handle: ({ db, caller, params }) => {
      db.blockAccount(params[0], caller);
      return 'account blocked successfully';
    },
  },
  {
    method: 'GET',
    pattern: /^\/accounts\/([^/]+)$/,
    handle: ({ db, caller, params }) => db.readableAccount(params[0], caller),
  },

  // transaction-service
  {
    method: 'POST',
    pattern: /^\/transactions\/transfer$/,
    roles: ['CUSTOMER'],
    status: 201,
    handle: ({ db, request, caller }) => db.transfer(request.body as TransferRequest, caller),
  },
  {
    method: 'GET',
    pattern: /^\/transactions\/account\/([^/]+)$/,
    handle: ({ db, caller, params }) => db.history(params[0], caller),
  },
  {
    method: 'POST',
    pattern: /^\/transactions\/([^/]+)\/verify$/,
    roles: ['CUSTOMER'],
    handle: ({ db, request, caller, params }) =>
      db.verifyOtp(params[0], request.params.get('otp') ?? '', caller),
  },
  {
    method: 'GET',
    pattern: /^\/transactions\/([^/]+)$/,
    handle: ({ db, caller, params }) => db.transaction(params[0], caller),
  },

  // payment-service
  {
    method: 'POST',
    pattern: /^\/payments\/create-order$/,
    roles: ['CUSTOMER'],
    status: 201,
    handle: ({ db, request, caller }) =>
      db.createPaymentOrder(request.body as CreatePaymentRequest, caller),
  },

  // audit-service
  {
    method: 'GET',
    pattern: /^\/audit\/events$/,
    roles: ['ADMIN'],
    handle: ({ db, request }) => db.searchAudit(auditQuery(request)),
  },
];

/** Network-like latency, so loading states are visible. */
const LATENCY_MS = 350;

/**
 * Answers gateway calls from MockDatabase when environment.useMockBackend is true.
 * It sits last in the interceptor chain, where the real HttpBackend would be.
 */
export const mockBackendInterceptor: HttpInterceptorFn = (request, next) => {
  if (!environment.useMockBackend || !isApiRequest(request.url)) return next(request);
  return handle(request, inject(MockDatabase)).pipe(
    materialize(), // delay errors as well as successes
    delay(LATENCY_MS),
    dematerialize(),
  );
};

function handle(request: HttpRequest<unknown>, db: MockDatabase): Observable<HttpEvent<unknown>> {
  const url = new URL(request.urlWithParams, window.location.origin);
  const path = decodeURIComponent(url.pathname).replace(new RegExp(`^.*${API_PREFIX}`), '');

  const caller = callerFrom(request);
  if (!caller) {
    return fail(request, new MockHttpError(401, null));
  }

  for (const route of ROUTES) {
    const match = route.method === request.method ? route.pattern.exec(path) : null;
    if (!match) continue;

    if (route.roles && !route.roles.some((role) => caller.roles.includes(role))) {
      return fail(request, MockHttpError.forbidden());
    }
    try {
      const body = route.handle({ request, caller, params: match.slice(1), db });
      return of(
        new HttpResponse({
          status: route.status ?? 200,
          body: structuredClone(body),
          url: request.url,
        }),
      );
    } catch (error) {
      if (error instanceof MockHttpError) return fail(request, error);
      throw error;
    }
  }
  return fail(request, MockHttpError.notFound(`No route for ${request.method} ${path}`));
}

function callerFrom(request: HttpRequest<unknown>): MockCaller | null {
  const token = request.headers.get('Authorization')?.replace(/^Bearer /, '');
  const claims = token ? decodeJwt<AccessTokenClaims>(token) : null;
  if (!claims?.sub || claims.exp * 1000 < Date.now()) return null;
  const roles = (claims.realm_access?.roles ?? []).filter(
    (role): role is Role => role === 'CUSTOMER' || role === 'ADMIN',
  );
  return { id: claims.sub, roles };
}

function auditQuery(request: HttpRequest<unknown>): AuditSearchQuery {
  const get = (key: string) => request.params.get(key) ?? undefined;
  return {
    actor: get('actor'),
    action: get('action'),
    resourceId: get('resourceId'),
    outcome: get('outcome') as AuditSearchQuery['outcome'],
    page: Number(get('page') ?? 0),
    size: Number(get('size') ?? 50),
  };
}

function fail(request: HttpRequest<unknown>, error: MockHttpError): Observable<never> {
  return throwError(
    () =>
      new HttpErrorResponse({
        status: error.status,
        statusText: String(error.status),
        error: error.body,
        url: request.url,
      }),
  );
}
