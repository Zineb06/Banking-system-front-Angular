import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { AuthService } from '@core/auth/auth.service';
import { DEMO_USERS, DemoUser } from '@core/mock/demo-users';
import { Alert } from '@shared/components/alert/alert';
import { Icon } from '@shared/components/icon/icon';
import { Logo } from '@shared/components/logo/logo';
import { Spinner } from '@shared/components/spinner/spinner';
import { EnumLabelPipe } from '@shared/pipes/enum-label.pipe';

/** Sign-in page: Keycloak (single sign-on) or, in mock mode, a demo user. */
@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alert, Icon, Logo, Spinner, EnumLabelPipe],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  /** Query params, bound by the router. */
  readonly returnUrl = input<string>();
  readonly reason = input<string>();

  protected readonly auth = inject(AuthService);
  protected readonly demoUsers = DEMO_USERS;
  protected readonly redirecting = signal<string | null>(null);
  protected readonly sessionExpired = computed(() => this.reason() === 'expired');

  protected signIn(register = false): void {
    this.redirecting.set(register ? 'register' : 'keycloak');
    void this.auth.login({ returnUrl: this.safeReturnUrl(), register });
  }

  protected signInAs(user: DemoUser): void {
    this.redirecting.set(user.key);
    void this.auth.login({ returnUrl: this.safeReturnUrl(), loginHint: user.key });
  }

  /** Only paths inside the app, never another site. */
  private safeReturnUrl(): string {
    const url = this.returnUrl();
    return url && url.startsWith('/') && !url.startsWith('//') ? url : '/';
  }
}
