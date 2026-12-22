import { TokenSet } from './token-set';

export interface AuthorizeOptions {
  /** Random value echoed back on the callback, checked against what was stored. */
  state: string;
  /** PKCE S256 challenge for the stored code verifier. */
  codeChallenge: string;
  /** Pre-fills the username, or picks the demo user in mock mode. */
  loginHint?: string;
  /** Opens the sign-up page instead of the sign-in page. */
  register?: boolean;
}

/** A sign-in that failed for a reason the person can act on; the message is shown as is. */
export class SignInError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SignInError';
  }
}

/**
 * Where people sign in. Two ways, same tokens afterwards:
 * - the sign-in form: signInWithPassword(email, password);
 * - the authorization-code flow (sign-up, single sign-on):
 *   authorizeUrl() -> /auth/callback?code&state -> exchangeCode().
 * Then refresh() ... -> logoutUrl(). Keycloak and the mock provider differ only in who answers.
 */
export abstract class IdentityProvider {
  /** true when people pick a demo user instead of typing a password. */
  abstract readonly isMock: boolean;

  /** Checks the credentials. Rejects with a SignInError when they are not accepted. */
  abstract signInWithPassword(email: string, password: string): Promise<TokenSet>;
  abstract authorizeUrl(options: AuthorizeOptions): string;
  abstract exchangeCode(code: string, codeVerifier: string): Promise<TokenSet>;
  abstract refresh(refreshToken: string): Promise<TokenSet>;
  abstract logoutUrl(idToken: string | null): string;
}

export function callbackUrl(): string {
  return `${window.location.origin}/auth/callback`;
}
