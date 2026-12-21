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

/**
 * Where people sign in. The app always runs the same authorization-code flow:
 * authorizeUrl() -> /auth/callback?code&state -> exchangeCode() -> refresh() ... -> logoutUrl().
 * Keycloak and the mock provider differ only in who answers.
 */
export abstract class IdentityProvider {
  /** true when people pick a demo user instead of typing a password. */
  abstract readonly isMock: boolean;

  abstract authorizeUrl(options: AuthorizeOptions): string;
  abstract exchangeCode(code: string, codeVerifier: string): Promise<TokenSet>;
  abstract refresh(refreshToken: string): Promise<TokenSet>;
  abstract logoutUrl(idToken: string | null): string;
}

export function callbackUrl(): string {
  return `${window.location.origin}/auth/callback`;
}
