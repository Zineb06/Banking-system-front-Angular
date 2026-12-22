import { SignInError } from './identity-provider';
import { decodeJwt } from './jwt';
import { KeycloakIdentityProvider, signInMessage } from './keycloak-identity-provider';
import { MockIdentityProvider } from './mock-identity-provider';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('KeycloakIdentityProvider.signInWithPassword', () => {
  const provider = new KeycloakIdentityProvider();
  afterEach(() => vi.unstubAllGlobals());

  it('sends a password grant for the banking-app client and returns the tokens', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        json(200, { access_token: 'a', refresh_token: 'r', id_token: 'i', expires_in: 300 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const tokens = await provider.signInWithPassword('alice@example.com', 's3cret-pass');

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:8180/realms/banking/protocol/openid-connect/token');
    const form = init.body as URLSearchParams;
    expect(form.get('grant_type')).toBe('password');
    expect(form.get('client_id')).toBe('banking-app');
    expect(form.get('username')).toBe('alice@example.com');
    expect(form.get('password')).toBe('s3cret-pass');
    expect(form.get('scope')).toContain('openid');
    expect(tokens).toMatchObject({ accessToken: 'a', refreshToken: 'r', idToken: 'i' });
  });

  it('rejects wrong credentials with a readable message', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          json(401, { error: 'invalid_grant', error_description: 'Invalid user credentials' }),
        ),
    );

    await expect(provider.signInWithPassword('alice@example.com', 'nope')).rejects.toEqual(
      new SignInError('Incorrect email or password.'),
    );
  });

  it('explains when Keycloak cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(provider.signInWithPassword('alice@example.com', 'x')).rejects.toThrow(
      /cannot be reached.*localhost:8180/,
    );
  });
});

describe('signInMessage', () => {
  it.each([
    [
      401,
      { error: 'invalid_grant', error_description: 'Invalid user credentials' },
      'Incorrect email or password.',
    ],
    [400, { error: 'invalid_grant', error_description: 'Account disabled' }, 'temporarily locked'],
    [
      400,
      { error: 'invalid_grant', error_description: 'Account is not fully set up' },
      'required action',
    ],
    [400, { error: 'unauthorized_client' }, 'Direct access grants'],
    [503, {}, 'had a problem'],
    [400, {}, 'Sign-in failed'],
  ])('maps %s %o', (status, body, expected) => {
    expect(signInMessage(status, body)).toContain(expected);
  });
});

describe('MockIdentityProvider.signInWithPassword', () => {
  const provider = new MockIdentityProvider();

  it('signs a demo user in by email, whatever the case', async () => {
    const tokens = await provider.signInWithPassword(' Alice@Example.com ', 'anything');
    const claims = decodeJwt<{ email: string; realm_access: { roles: string[] } }>(
      tokens.accessToken,
    );
    expect(claims?.email).toBe('alice@example.com');
    expect(claims?.realm_access.roles).toContain('CUSTOMER');
  });

  it('refuses an unknown email or an empty password', async () => {
    await expect(provider.signInWithPassword('nobody@example.com', 'x')).rejects.toBeInstanceOf(
      SignInError,
    );
    await expect(provider.signInWithPassword('alice@example.com', '')).rejects.toBeInstanceOf(
      SignInError,
    );
  });
});
