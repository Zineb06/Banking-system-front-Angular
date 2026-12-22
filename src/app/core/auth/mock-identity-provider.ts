import { Injectable } from '@angular/core';
import { AccessTokenClaims } from '@core/models/banking.models';
import { DEMO_USERS, DemoUser, findDemoUser, findDemoUserBySub } from '../mock/demo-users';
import { AuthorizeOptions, IdentityProvider, SignInError, callbackUrl } from './identity-provider';
import { decodeJwt, encodeUnsignedJwt } from './jwt';
import { TokenSet } from './token-set';

const TOKEN_LIFESPAN_SECONDS = 300; // same as accessTokenLifespan in the realm

/**
 * Stands in for Keycloak while the backend is not running: the "authorization code"
 * is the demo user's key, and tokens carry the same claims Keycloak would put in them.
 */
@Injectable()
export class MockIdentityProvider extends IdentityProvider {
  readonly isMock = true;

  /** Any non-empty password works for a demo user's email. */
  async signInWithPassword(email: string, password: string): Promise<TokenSet> {
    const user = DEMO_USERS.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!user || !password) throw new SignInError('Incorrect email or password.');
    return this.issueTokens(user);
  }

  authorizeUrl({ state, loginHint }: AuthorizeOptions): string {
    const user = findDemoUser(loginHint ?? '') ?? DEMO_USERS[0];
    const params = new URLSearchParams({ code: user.key, state });
    return `${callbackUrl()}?${params}`;
  }

  async exchangeCode(code: string): Promise<TokenSet> {
    const user = findDemoUser(code);
    if (!user) throw new Error('Unknown demo user.');
    return this.issueTokens(user);
  }

  async refresh(refreshToken: string): Promise<TokenSet> {
    const claims = decodeJwt<AccessTokenClaims>(refreshToken);
    const user = claims ? findDemoUserBySub(claims.sub) : undefined;
    if (!user) throw new Error('Invalid refresh token.');
    return this.issueTokens(user);
  }

  logoutUrl(): string {
    return `${window.location.origin}/login`;
  }

  private issueTokens(user: DemoUser): TokenSet {
    const now = Math.floor(Date.now() / 1000);
    const claims: AccessTokenClaims = {
      sub: user.sub,
      exp: now + TOKEN_LIFESPAN_SECONDS,
      email: user.email,
      preferred_username: user.email,
      given_name: user.firstName,
      family_name: user.lastName,
      name: `${user.firstName} ${user.lastName}`,
      realm_access: { roles: [...user.roles, 'default-roles-banking'] },
    };
    return {
      accessToken: encodeUnsignedJwt(claims),
      refreshToken: encodeUnsignedJwt({ sub: user.sub, exp: now + 1800 }),
      idToken: null,
      expiresAt: (now + TOKEN_LIFESPAN_SECONDS) * 1000,
    };
  }
}
