import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AccessTokenClaims, CurrentUser, Role } from '@core/models/banking.models';
import { IdentityProvider } from './identity-provider';
import { base64UrlEncodeBytes, decodeJwt } from './jwt';
import { TokenSet, tokenStorage } from './token-set';

const PENDING_LOGIN_KEY = 'banking.pending-login';
/** Refresh this long before the access token expires. */
const REFRESH_MARGIN_MS = 30_000;
const APP_ROLES: readonly Role[] = ['CUSTOMER', 'ADMIN'];

interface PendingLogin {
  state: string;
  codeVerifier: string;
  returnUrl: string;
}

export interface LoginOptions {
  returnUrl?: string;
  loginHint?: string;
  register?: boolean;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly provider = inject(IdentityProvider);
  private readonly router = inject(Router);

  private readonly tokens = signal<TokenSet | null>(null);
  private refreshTimer: ReturnType<typeof setTimeout> | undefined;

  readonly isMock = this.provider.isMock;
  readonly user = computed(() => toUser(this.tokens()?.accessToken));
  readonly isAuthenticated = computed(() => this.user() !== null);
  readonly isAdmin = computed(() => this.hasRole('ADMIN'));
  readonly isCustomer = computed(() => this.hasRole('CUSTOMER'));

  /** Restores the session of this tab, if any. Runs once before the first navigation. */
  async init(): Promise<void> {
    const stored = tokenStorage.read();
    if (!stored) return;
    if (stored.expiresAt - REFRESH_MARGIN_MS > Date.now()) {
      this.setTokens(stored);
      return;
    }
    if (stored.refreshToken) {
      await this.refresh(stored.refreshToken);
    } else {
      tokenStorage.clear();
    }
  }

  accessToken(): string | null {
    return this.tokens()?.accessToken ?? null;
  }

  hasRole(role: Role): boolean {
    return this.user()?.roles.includes(role) ?? false;
  }

  /** Where a signed-in person lands by default. */
  homeUrl(): string {
    return this.isAdmin() && !this.isCustomer() ? '/admin' : '/dashboard';
  }

  /**
   * The sign-in form: checks the credentials with the identity provider and starts the session.
   * Returns where to go next. Rejects with a SignInError the form can show.
   */
  async signInWithPassword(email: string, password: string, returnUrl = '/'): Promise<string> {
    this.setTokens(await this.provider.signInWithPassword(email.trim(), password));
    return returnUrl === '/' ? this.homeUrl() : returnUrl;
  }

  /** Starts the authorization code flow with PKCE: leaves the app for the sign-in page. */
  async login({ returnUrl = '/', loginHint, register }: LoginOptions = {}): Promise<void> {
    const codeVerifier = randomString(64);
    const pending: PendingLogin = { state: randomString(24), codeVerifier, returnUrl };
    sessionStorage.setItem(PENDING_LOGIN_KEY, JSON.stringify(pending));

    const codeChallenge = await sha256Base64Url(codeVerifier);
    window.location.assign(
      this.provider.authorizeUrl({ state: pending.state, codeChallenge, loginHint, register }),
    );
  }

  /** Finishes the flow on /auth/callback. Returns where to go next. */
  async completeLogin(code: string, state: string): Promise<string> {
    const pending = readPendingLogin();
    sessionStorage.removeItem(PENDING_LOGIN_KEY);
    if (!pending || pending.state !== state) {
      throw new Error('The sign-in response does not match the request. Please sign in again.');
    }
    this.setTokens(await this.provider.exchangeCode(code, pending.codeVerifier));
    return pending.returnUrl === '/' ? this.homeUrl() : pending.returnUrl;
  }

  logout(): void {
    const idToken = this.tokens()?.idToken ?? null;
    this.clearSession();
    window.location.assign(this.provider.logoutUrl(idToken));
  }

  /** Called when the API answers 401: the token is gone or no longer accepted. */
  handleSessionExpired(): void {
    if (!this.tokens()) return;
    this.clearSession();
    void this.router.navigate(['/login'], {
      queryParams: { reason: 'expired', returnUrl: this.router.url },
    });
  }

  private async refresh(refreshToken: string): Promise<void> {
    try {
      this.setTokens(await this.provider.refresh(refreshToken));
    } catch {
      this.handleSessionExpired();
      this.clearSession();
    }
  }

  private setTokens(tokens: TokenSet): void {
    this.tokens.set(tokens);
    tokenStorage.write(tokens);
    this.scheduleRefresh(tokens);
  }

  private scheduleRefresh({ refreshToken, expiresAt }: TokenSet): void {
    clearTimeout(this.refreshTimer);
    if (!refreshToken) return;
    const delay = Math.max(expiresAt - Date.now() - REFRESH_MARGIN_MS, 0);
    this.refreshTimer = setTimeout(() => void this.refresh(refreshToken), delay);
  }

  private clearSession(): void {
    clearTimeout(this.refreshTimer);
    this.tokens.set(null);
    tokenStorage.clear();
  }
}

function toUser(accessToken: string | undefined): CurrentUser | null {
  if (!accessToken) return null;
  const claims = decodeJwt<AccessTokenClaims>(accessToken);
  if (!claims?.sub) return null;

  const firstName = claims.given_name ?? '';
  const lastName = claims.family_name ?? '';
  const email = claims.email ?? claims.preferred_username ?? '';
  return {
    id: claims.sub,
    email,
    firstName,
    lastName,
    fullName: claims.name ?? (`${firstName} ${lastName}`.trim() || email),
    roles: (claims.realm_access?.roles ?? []).filter((role): role is Role =>
      APP_ROLES.includes(role as Role),
    ),
  };
}

function readPendingLogin(): PendingLogin | null {
  try {
    const raw = sessionStorage.getItem(PENDING_LOGIN_KEY);
    return raw ? (JSON.parse(raw) as PendingLogin) : null;
  } catch {
    return null;
  }
}

function randomString(byteLength: number): string {
  return base64UrlEncodeBytes(crypto.getRandomValues(new Uint8Array(byteLength)));
}

async function sha256Base64Url(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return base64UrlEncodeBytes(new Uint8Array(digest));
}
