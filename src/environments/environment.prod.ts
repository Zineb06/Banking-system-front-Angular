import { AppEnvironment } from './environment.model';

/** Production build (`ng build`). Serve the app behind the same origin as the gateway. */
export const environment: AppEnvironment = {
  production: true,
  apiGatewayUrl: '',
  useMockBackend: false,
  keycloak: {
    url: 'http://localhost:8180',
    realm: 'banking',
    clientId: 'banking-app',
  },
};
