import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { Alert } from '@shared/components/alert/alert';
import { Spinner } from '@shared/components/spinner/spinner';

/** Redirect target of the sign-in page (/auth/callback?code=…&state=…). */
@Component({
  selector: 'app-auth-callback',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Alert, Spinner],
  styles: `
    :host {
      display: grid;
      place-items: center;
      min-height: 100vh;
      padding: var(--space-6);
    }
    .box {
      display: grid;
      gap: var(--space-4);
      width: min(440px, 100%);
    }
  `,
  template: `
    <div class="box">
      @if (error()) {
        <app-alert tone="danger" title="Sign-in failed">{{ error() }}</app-alert>
        <a routerLink="/login" class="btn btn-primary">Back to sign in</a>
      } @else {
        <app-spinner label="Signing you in…" />
      }
    </div>
  `,
})
export class AuthCallback implements OnInit {
  readonly code = input<string>();
  readonly state = input<string>();
  /** Set by Keycloak when sign-in was cancelled or refused. */
  readonly error_description = input<string>();

  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly error = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    const code = this.code();
    const state = this.state();
    if (!code || !state) {
      this.error.set(this.error_description() ?? 'The sign-in response is incomplete.');
      return;
    }
    try {
      const next = await this.auth.completeLogin(code, state);
      await this.router.navigateByUrl(next, { replaceUrl: true });
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Unexpected error.');
    }
  }
}
