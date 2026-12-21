export interface KeycloakSettings {
  /** Base URL of the Keycloak server, without /realms. */
  url: string;
  realm: string;
  /** Public client with PKCE (S256), see keycloak/banking-realm.json. */
  clientId: string;
}

export interface AppEnvironment {
  production: boolean;
  /** Base URL of the API gateway. Empty means same origin (dev proxy or reverse proxy). */
  apiGatewayUrl: string;
  /** Serve /api/v1/** from the in-memory mock backend instead of the network. */
  useMockBackend: boolean;
  keycloak: KeycloakSettings;
}
