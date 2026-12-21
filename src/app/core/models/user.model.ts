/** Realm roles defined in keycloak/banking-realm.json that a person can hold. */
export type Role = 'CUSTOMER' | 'ADMIN';

/** The signed-in person, read from the Keycloak access token. */
export interface CurrentUser {
  /** Keycloak user id ("sub"): ownerId on accounts, actor in the audit trail. */
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  roles: Role[];
}

/** Claims of a Keycloak access token that the app reads. */
export interface AccessTokenClaims {
  sub: string;
  exp: number;
  email?: string;
  preferred_username?: string;
  given_name?: string;
  family_name?: string;
  name?: string;
  realm_access?: { roles?: string[] };
}
