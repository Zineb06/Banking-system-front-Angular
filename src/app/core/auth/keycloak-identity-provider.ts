import { Injectable } from '@angular/core';
import { environment } from '@env/environment';
import { AuthorizeOptions, IdentityProvider, callbackUrl } from './identity-provider';
import { TokenResponse, TokenSet, toTokenSet } from './token-set';

/**
 * OpenID Connect authorization code flow with PKCE against the "banking" realm.
 * The banking-app client is public (no secret) and requires S256, see keycloak/banking-realm.json.
 */
@Injectable()
export class KeycloakIdentityProvider extends IdentityProvider {
  readonly isMock = false;

  private readonly settings = environment.keycloak;
  private readonly baseUrl = `${this.settings.url}/realms/${this.settings.realm}/protocol/openid-connect`;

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

  /** Plain fetch: the token endpoint must not go through the API interceptors. */
  private async requestTokens(form: Record<string, string>): Promise<TokenSet> {
    const response = await fetch(`${this.baseUrl}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: this.settings.clientId, ...form }),
    });
    if (!response.ok) {
      throw new Error(`Keycloak refused the token request (${response.status}).`);
    }
    return toTokenSet((await response.json()) as TokenResponse);
  }
}
