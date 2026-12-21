import { base64UrlEncodeBytes, decodeJwt, encodeUnsignedJwt } from './jwt';
import { toTokenSet, tokenStorage } from './token-set';

describe('JWT helpers', () => {
  it('round-trips claims through an unsigned token', () => {
    const claims = { sub: 'user-1', realm_access: { roles: ['CUSTOMER'] }, name: 'Zoë Ünïcode' };
    const token = encodeUnsignedJwt(claims);

    expect(token.split('.')).toHaveLength(3);
    expect(decodeJwt(token)).toEqual(claims);
  });

  it('writes the alg:none header', () => {
    const header = decodeJwt<Record<string, string>>(`x.${encodeUnsignedJwt({}).split('.')[0]}`);
    expect(header).toEqual({ alg: 'none', typ: 'JWT' });
  });

  it('returns null for malformed tokens', () => {
    expect(decodeJwt('not-a-token')).toBeNull();
    expect(decodeJwt('a.%%%.c')).toBeNull();
    expect(decodeJwt('')).toBeNull();
  });

  it('encodes bytes as base64url without padding', () => {
    expect(base64UrlEncodeBytes(new Uint8Array([251, 255]))).toBe('-_8');
  });
});

describe('token set', () => {
  beforeEach(() => sessionStorage.clear());

  it('maps a token response and computes the expiry time', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));

    const tokens = toTokenSet({ access_token: 'access', expires_in: 300 });

    expect(tokens).toEqual({
      accessToken: 'access',
      refreshToken: null,
      idToken: null,
      expiresAt: Date.parse('2026-01-01T00:05:00Z'),
    });
    vi.useRealTimers();
  });

  it('stores, reads and clears the session', () => {
    const tokens = { accessToken: 'a', refreshToken: 'r', idToken: 'i', expiresAt: 123 };

    tokenStorage.write(tokens);
    expect(tokenStorage.read()).toEqual(tokens);

    tokenStorage.clear();
    expect(tokenStorage.read()).toBeNull();
  });

  it('ignores corrupted storage', () => {
    sessionStorage.setItem('banking.session', '{broken');
    expect(tokenStorage.read()).toBeNull();
  });
});
