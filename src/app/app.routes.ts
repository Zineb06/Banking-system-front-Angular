import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from '@core/auth/auth.guards';
import { AuthService } from '@core/auth/auth.service';
import { Shell } from '@core/layout/shell/shell';

/**
 * Pages are lazy-loaded. Role guards mirror the services' SecurityConfig:
 * moving money and opening accounts is for CUSTOMER, the audit trail and blocking for ADMIN;
 * a single account or transfer can be read by its owner or an admin.
 */
export const routes: Routes = [
  {
    path: 'login',
    title: 'Sign in',
    canActivate: [guestGuard],
    loadComponent: () => import('@features/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'auth/callback',
    title: 'Signing in',
    loadComponent: () =>
      import('@features/auth/callback/auth-callback').then((m) => m.AuthCallback),
  },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: () => inject(AuthService).homeUrl() },

      // customer
      {
        path: '',
        canActivate: [roleGuard('CUSTOMER')],
        children: [
          {
            path: 'dashboard',
            title: 'Dashboard',
            loadComponent: () => import('@features/dashboard/dashboard').then((m) => m.Dashboard),
          },
          {
            path: 'accounts',
            title: 'Accounts',
            loadComponent: () => import('@features/accounts/accounts').then((m) => m.Accounts),
          },
          {
            path: 'transfers',
            title: 'Send money',
            loadComponent: () => import('@features/transfers/transfers').then((m) => m.Transfers),
          },
          {
            path: 'transactions',
            title: 'Transactions',
            loadComponent: () =>
              import('@features/transactions/transactions').then((m) => m.Transactions),
          },
          {
            path: 'payments',
            title: 'Payments',
            loadComponent: () => import('@features/payments/payments').then((m) => m.Payments),
          },
        ],
      },

      // owner or admin
      {
        path: 'accounts/:accountNumber',
        title: 'Account',
        canActivate: [roleGuard('CUSTOMER', 'ADMIN')],
        loadComponent: () =>
          import('@features/accounts/account-detail/account-detail').then((m) => m.AccountDetail),
      },
      {
        path: 'transactions/:id',
        title: 'Transfer',
        canActivate: [roleGuard('CUSTOMER', 'ADMIN')],
        loadComponent: () =>
          import('@features/transactions/transaction-detail/transaction-detail').then(
            (m) => m.TransactionDetail,
          ),
      },

      // admin
      {
        path: 'admin',
        canActivate: [roleGuard('ADMIN')],
        children: [
          {
            path: '',
            title: 'Administration',
            loadComponent: () =>
              import('@features/admin/overview/admin-overview').then((m) => m.AdminOverview),
          },
          {
            path: 'accounts',
            title: 'Account lookup',
            loadComponent: () =>
              import('@features/admin/account-lookup/account-lookup').then((m) => m.AccountLookup),
          },
          {
            path: 'audit',
            title: 'Audit trail',
            loadComponent: () => import('@features/audit/audit').then((m) => m.Audit),
          },
        ],
      },

      {
        path: 'forbidden',
        title: 'Access denied',
        loadComponent: () => import('@features/errors/error-page').then((m) => m.ErrorPage),
        data: {
          code: '403',
          title: 'Access denied',
          message: 'Your role does not give access to this page.',
          icon: 'lock',
        },
      },
    ],
  },
  {
    path: '**',
    title: 'Page not found',
    loadComponent: () => import('@features/errors/error-page').then((m) => m.ErrorPage),
  },
];
