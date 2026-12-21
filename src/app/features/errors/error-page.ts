import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { Icon, IconName } from '@shared/components/icon/icon';

/** Full-page message for 404 and 403. Configured through route data. */
@Component({
  selector: 'app-error-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon],
  styles: `
    :host {
      display: grid;
      place-items: center;
      min-height: 70vh;
      padding: var(--space-6);
      text-align: center;
    }
    .box {
      display: grid;
      justify-items: center;
      gap: var(--space-3);
      max-width: 440px;
    }
    .icon-box {
      display: grid;
      place-items: center;
      width: 64px;
      height: 64px;
      border-radius: 50%;
      background: var(--color-neutral-soft);
      color: var(--color-text-muted);
    }
    .code {
      color: var(--color-primary);
      font-weight: 700;
      letter-spacing: 0.12em;
    }
    h1 {
      font-size: 1.6rem;
    }
    p {
      color: var(--color-text-muted);
    }
  `,
  template: `
    <div class="box">
      <span class="icon-box"><app-icon [name]="icon()" [size]="28" /></span>
      <span class="code">{{ code() }}</span>
      <h1>{{ title() }}</h1>
      <p>{{ message() }}</p>
      <a class="btn btn-primary" [routerLink]="auth.isAuthenticated() ? auth.homeUrl() : '/login'">
        {{ auth.isAuthenticated() ? 'Go to my home page' : 'Sign in' }}
      </a>
    </div>
  `,
})
export class ErrorPage {
  readonly code = input('404');
  readonly title = input('Page not found');
  readonly message = input('The page you are looking for does not exist or has moved.');
  readonly icon = input<IconName>('search');

  protected readonly auth = inject(AuthService);
}
