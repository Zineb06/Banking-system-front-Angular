import { AppEnvironment } from './environment.model';

/**
 * Local development against the real backend (`npm run start:backend`):
 * sign-in with Keycloak on :8180, API calls to /api/** forwarded by proxy.conf.json to the gateway on :8080.
 */
export const environment: AppEnvironment = {
  production: false,
  apiGatewayUrl: '',
  useMockBackend: false,
  keycloak: {
    url: 'http://localhost:8180',
    realm: 'banking',
    clientId: 'banking-app',
  },
};
