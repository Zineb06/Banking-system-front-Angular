import { Injectable } from '@angular/core';
import { environment } from '@env/environment';
import { AuthorizeOptions, IdentityProvider, SignInError, callbackUrl } from './identity-provider';
import { TokenResponse, TokenSet, toTokenSet } from './token-set';

interface KeycloakError {
  error?: string;
  error_description?: string;
}

/**
 * OpenID Connect against the "banking" realm, for the public banking-app client
 * (no secret, see keycloak/banking-realm.json):
 * - the app's sign-in form sends the credentials to the token endpoint (password grant,
 *   "Direct access grants" on the client);
 * - sign-up uses the authorization code flow with PKCE (S256) on Keycloak's registration page.
 */
@Injectable()
export class KeycloakIdentityProvider extends IdentityProvider {
  readonly isMock = false;

  private readonly settings = environment.keycloak;
  private readonly baseUrl = `${this.settings.url}/realms/${this.settings.realm}/protocol/openid-connect`;

  async signInWithPassword(email: string, password: string): Promise<TokenSet> {
    let response: Response;
    try {
      response = await this.postToTokenEndpoint({
        grant_type: 'password',
        username: email,
        password,
        scope: 'openid profile email',
      });
    } catch {
      throw new SignInError(
        `The sign-in server cannot be reached. Check that Keycloak is running at ${this.settings.url}.`,
      );
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as KeycloakError;
      throw new SignInError(signInMessage(response.status, body));
    }
    return toTokenSet((await response.json()) as TokenResponse);
  }

  authorizeUrl({ state, codeChallenge, loginHint, register }: AuthorizeOptions): string {
    const params = new URLSearchParams({
      client_id: this.settings.clientId,
      redirect_uri: callbackUrl(),
      response_type: 'code',
      scope: 'openid profile email',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });
    if (loginHint) params.set('login_hint', loginHint);
    const endpoint = register ? 'registrations' : 'auth';
    return `${this.baseUrl}/${endpoint}?${params}`;
  }

  exchangeCode(code: string, codeVerifier: string): Promise<TokenSet> {
    return this.requestTokens({
      grant_type: 'authorization_code',
      code,
      redirect_uri: callbackUrl(),
      code_verifier: codeVerifier,
    });
  }

  refresh(refreshToken: string): Promise<TokenSet> {
    return this.requestTokens({ grant_type: 'refresh_token', refresh_token: refreshToken });
  }

  logoutUrl(idToken: string | null): string {
    const params = new URLSearchParams({
      client_id: this.settings.clientId,
      post_logout_redirect_uri: `${window.location.origin}/login`,
    });
    if (idToken) params.set('id_token_hint', idToken);
    return `${this.baseUrl}/logout?${params}`;
  }

  private async requestTokens(form: Record<string, string>): Promise<TokenSet> {
    const response = await this.postToTokenEndpoint(form);
    if (!response.ok) {
      throw new Error(`Keycloak refused the token request (${response.status}).`);
    }
    return toTokenSet((await response.json()) as TokenResponse);
  }

  /** Plain fetch: the token endpoint must not go through the API interceptors. */
  private postToTokenEndpoint(form: Record<string, string>): Promise<Response> {
    return fetch(`${this.baseUrl}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: this.settings.clientId, ...form }),
    });
  }
}

/** Keycloak's token errors, in words a customer understands. */
export function signInMessage(status: number, { error, error_description }: KeycloakError): string {
  const description = (error_description ?? '').toLowerCase();
  if (error === 'invalid_grant') {
    if (description.includes('disabled') || description.includes('locked')) {
      return 'This account is temporarily locked after too many failed attempts. Try again in a few minutes.';
    }
    if (description.includes('not fully set up')) {
      return 'This account still has a required action pending. Finish it on the Keycloak sign-in page.';
    }
    return 'Incorrect email or password.';
  }
  if (error === 'unauthorized_client') {
    return 'Password sign-in is turned off for this app in Keycloak (Direct access grants).';
  }
  if (status >= 500) {
    return 'The sign-in server had a problem. Please try again.';
  }
  return 'Sign-in failed. Please try again.';
}
