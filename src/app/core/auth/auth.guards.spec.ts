import { EnvironmentInjector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { Role } from '@core/models/banking.models';
import { authGuard, guestGuard, roleGuard } from './auth.guards';
import { AuthService } from './auth.service';

class FakeAuthService {
  readonly roles = signal<Role[] | null>(null);
  readonly isAuthenticated = () => this.roles() !== null;
  hasRole(role: Role): boolean {
    return this.roles()?.includes(role) ?? false;
  }
  homeUrl(): string {
    return this.hasRole('ADMIN') ? '/admin' : '/dashboard';
  }
}

describe('auth guards', () => {
  let auth: FakeAuthService;
  let router: Router;

  const route = {} as ActivatedRouteSnapshot;
  const state = (url: string) => ({ url }) as RouterStateSnapshot;
  const run = <T>(fn: () => T): T => TestBed.inject(EnvironmentInjector).runInContext(fn);
  const asUrl = (result: unknown) => router.serializeUrl(result as UrlTree);

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useClass: FakeAuthService }],
    });
    auth = TestBed.inject(AuthService) as unknown as FakeAuthService;
    router = TestBed.inject(Router);
  });

  describe('authGuard', () => {
    it('lets signed-in people through', () => {
      auth.roles.set(['CUSTOMER']);
      expect(run(() => authGuard(route, state('/accounts')))).toBe(true);
    });

    it('sends others to the login page with a return URL', () => {
      const result = run(() => authGuard(route, state('/accounts')));
      expect(result).toBeInstanceOf(UrlTree);
      expect(asUrl(result)).toBe('/login?returnUrl=%2Faccounts');
    });
  });

  describe('guestGuard', () => {
    it('shows the login page to signed-out people', () => {
      expect(run(() => guestGuard(route, state('/login')))).toBe(true);
    });

    it('sends a signed-in customer to the dashboard', () => {
      auth.roles.set(['CUSTOMER']);
      expect(asUrl(run(() => guestGuard(route, state('/login'))))).toBe('/dashboard');
    });

    it('sends a signed-in admin to the admin home', () => {
      auth.roles.set(['ADMIN']);
      expect(asUrl(run(() => guestGuard(route, state('/login'))))).toBe('/admin');
    });
  });

  describe('roleGuard', () => {
    it('allows a matching role', () => {
      auth.roles.set(['CUSTOMER']);
      expect(run(() => roleGuard('CUSTOMER')(route, state('/transfers')))).toBe(true);
    });

    it('allows any of several roles', () => {
      auth.roles.set(['ADMIN']);
      expect(run(() => roleGuard('CUSTOMER', 'ADMIN')(route, state('/accounts/1')))).toBe(true);
    });

    it('redirects to /forbidden without the role', () => {
      auth.roles.set(['CUSTOMER']);
      expect(asUrl(run(() => roleGuard('ADMIN')(route, state('/admin'))))).toBe('/forbidden');
    });
  });
});
