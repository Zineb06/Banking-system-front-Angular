/** Tokens of the current session. Kept in sessionStorage: gone when the tab closes. */
export interface TokenSet {
  accessToken: string;
  refreshToken: string | null;
  idToken: string | null;
  /** Epoch milliseconds. */
  expiresAt: number;
}

/** Token endpoint response (OAuth 2.0 / OpenID Connect). */
export interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  id_token?: string;
  expires_in: number;
}

export function toTokenSet(response: TokenResponse): TokenSet {
  return {
    accessToken: response.access_token,
    refreshToken: response.refresh_token ?? null,
    idToken: response.id_token ?? null,
    expiresAt: Date.now() + response.expires_in * 1000,
  };
}

const STORAGE_KEY = 'banking.session';

export const tokenStorage = {
  read(): TokenSet | null {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as TokenSet) : null;
    } catch {
      return null;
    }
  },
  write(tokens: TokenSet): void {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
  },
  clear(): void {
    sessionStorage.removeItem(STORAGE_KEY);
  },
};
