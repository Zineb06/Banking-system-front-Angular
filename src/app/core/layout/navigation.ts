import { Role } from '@core/models/banking.models';
import { IconName } from '@shared/components/icon/icon';

export interface NavItem {
  label: string;
  path: string;
  icon: IconName;
  /** Shown to people holding any of these roles. */
  roles: Role[];
  /** Highlight only on an exact URL match. */
  exact?: boolean;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const NAVIGATION: NavSection[] = [
  {
    title: 'Banking',
    items: [
      { label: 'Dashboard', path: '/dashboard', icon: 'dashboard', roles: ['CUSTOMER'] },
      { label: 'Accounts', path: '/accounts', icon: 'wallet', roles: ['CUSTOMER'] },
      { label: 'Send money', path: '/transfers', icon: 'send', roles: ['CUSTOMER'] },
      { label: 'Transactions', path: '/transactions', icon: 'list', roles: ['CUSTOMER'] },
      { label: 'Payments', path: '/payments', icon: 'card', roles: ['CUSTOMER'] },
    ],
  },
  {
    title: 'Administration',
    items: [
      { label: 'Overview', path: '/admin', icon: 'shield', roles: ['ADMIN'], exact: true },
      { label: 'Account lookup', path: '/admin/accounts', icon: 'search', roles: ['ADMIN'] },
      { label: 'Audit trail', path: '/admin/audit', icon: 'audit', roles: ['ADMIN'] },
    ],
  },
];

export function navigationFor(roles: Role[]): NavSection[] {
  return NAVIGATION.map((section) => ({
    ...section,
    items: section.items.filter((item) => item.roles.some((role) => roles.includes(role))),
  })).filter((section) => section.items.length > 0);
}
