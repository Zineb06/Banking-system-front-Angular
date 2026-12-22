import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { SignInError } from '@core/auth/identity-provider';
import { DEMO_USERS, DemoUser } from '@core/mock/demo-users';
import { Alert } from '@shared/components/alert/alert';
import { FormField } from '@shared/components/form-field/form-field';
import { Icon } from '@shared/components/icon/icon';
import { Logo } from '@shared/components/logo/logo';
import { Spinner } from '@shared/components/spinner/spinner';
import { EnumLabelPipe } from '@shared/pipes/enum-label.pipe';

/**
 * Sign-in page. With the real backend: an email and password form checked by Keycloak.
 * In demo mode (mock backend): pick a demo user.
 */
@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Alert, FormField, Icon, Logo, Spinner, EnumLabelPipe],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  /** Query params, bound by the router. */
  readonly returnUrl = input<string>();
  readonly reason = input<string>();

  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly demoUsers = DEMO_USERS;
  protected readonly redirecting = signal<string | null>(null);
  protected readonly signingIn = signal(false);
  protected readonly signInError = signal<string | null>(null);
  protected readonly showPassword = signal(false);
  protected readonly sessionExpired = computed(() => this.reason() === 'expired');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected async submit(): Promise<void> {
    if (this.signingIn()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.signingIn.set(true);
    this.signInError.set(null);
    const { email, password } = this.form.getRawValue();
    try {
      const next = await this.auth.signInWithPassword(email, password, this.safeReturnUrl());
      await this.router.navigateByUrl(next);
    } catch (error) {
      this.signInError.set(
        error instanceof SignInError ? error.message : 'Sign-in failed. Please try again.',
      );
      this.form.controls.password.reset();
    } finally {
      this.signingIn.set(false);
    }
  }

  /** Sign-up happens on Keycloak's registration page, then comes back signed in. */
  protected register(): void {
    this.redirecting.set('register');
    void this.auth.login({ returnUrl: this.safeReturnUrl(), register: true });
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
