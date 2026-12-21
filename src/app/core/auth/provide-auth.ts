import {
  EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
  provideAppInitializer,
} from '@angular/core';
import { environment } from '@env/environment';
import { AuthService } from './auth.service';
import { IdentityProvider } from './identity-provider';
import { KeycloakIdentityProvider } from './keycloak-identity-provider';
import { MockIdentityProvider } from './mock-identity-provider';

/** Picks Keycloak or the demo sign-in, and restores the session before the first route loads. */
export function provideAuth(): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: IdentityProvider,
      useClass: environment.useMockBackend ? MockIdentityProvider : KeycloakIdentityProvider,
    },
    provideAppInitializer(() => inject(AuthService).init()),
  ]);
}
