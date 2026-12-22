import { AppEnvironment } from './environment.model';

/**
 * Public demo (`ng build --configuration demo`), e.g. on Vercel: an optimised production
 * build that answers /api/v1/** from the in-memory mock backend, so no server is needed.
 */
export const environment: AppEnvironment = {
  production: true,
  apiGatewayUrl: '',
  useMockBackend: true,
  keycloak: {
    url: 'http://localhost:8180',
    realm: 'banking',
    clientId: 'banking-app',
  },
};
