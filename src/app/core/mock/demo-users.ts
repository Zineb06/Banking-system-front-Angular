import { Role } from '@core/models/banking.models';

export interface DemoUser {
  /** Used as the login hint / authorization code in mock mode. */
  key: string;
  sub: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: Role[];
  description: string;
}

/** The two users of keycloak/banking-realm.json, plus a second customer to receive transfers. */
export const DEMO_USERS: readonly DemoUser[] = [
  {
    key: 'alice',
    sub: '7f1d2c3b-4a5e-4f60-9b7c-a11ce0000001',
    email: 'alice@example.com',
    firstName: 'Alice',
    lastName: 'Demo',
    roles: ['CUSTOMER'],
    description: 'Customer with savings and current accounts',
  },
  {
    key: 'bob',
    sub: '2b8e9f10-1c2d-4e3f-8a9b-b0b000000002',
    email: 'bob@example.com',
    firstName: 'Bob',
    lastName: 'Martin',
    roles: ['CUSTOMER'],
    description: 'Second customer, receives Alice’s transfers',
  },
  {
    key: 'admin',
    sub: '9c0a1b2c-3d4e-4f5a-8b6c-ad0000000003',
    email: 'admin@banking.local',
    firstName: 'Admin',
    lastName: 'Demo',
    roles: ['ADMIN'],
    description: 'Audit trail, account lookup and blocking',
  },
];

export function findDemoUser(key: string): DemoUser | undefined {
  return DEMO_USERS.find((user) => user.key === key);
}

export function findDemoUserBySub(sub: string): DemoUser | undefined {
  return DEMO_USERS.find((user) => user.sub === sub);
}
