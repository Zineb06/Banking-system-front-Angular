import { AppEnvironment } from './environment.model';

/** Local development. Used by `ng serve` (development configuration). */
export const environment: AppEnvironment = {
  production: false,
  /** Empty: requests go to /api/... and proxy.conf.json forwards them to the gateway on :8080. */
  apiGatewayUrl: '',
  /**
   * true: an HTTP interceptor answers /api/v1/** with in-memory data that follows the backend rules.
   * Set to false once the gateway, Keycloak and the services are running.
   */
  useMockBackend: true,
  keycloak: {
    url: 'http://localhost:8180',
    realm: 'banking',
    clientId: 'banking-app',
  },
};
