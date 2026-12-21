import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '@core/services/toast.service';
import { Icon, IconName } from '../icon/icon';

const ICONS: Record<string, IconName> = {
  success: 'check',
  error: 'alert',
  warning: 'alert',
  info: 'info',
};

/** Renders ToastService messages. Placed once, in the root component. */
@Component({
  selector: 'app-toast-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  styles: `
    :host {
      position: fixed;
      right: var(--space-4);
      bottom: var(--space-4);
      z-index: 200;
      display: grid;
      gap: var(--space-2);
      width: min(380px, calc(100vw - 2rem));
    }
    .toast {
      display: flex;
      gap: var(--space-3);
      align-items: flex-start;
      padding: var(--space-4);
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-left: 4px solid;
      border-radius: var(--radius-md);
      box-shadow: var(--shadow-md);
      animation: slide 0.2s ease-out;
    }
    .success {
      border-left-color: var(--color-success);
      color: var(--color-success);
    }
    .error {
      border-left-color: var(--color-danger);
      color: var(--color-danger);
    }
    .warning {
      border-left-color: #d69e00;
      color: var(--color-warning);
    }
    .info {
      border-left-color: var(--color-info);
      color: var(--color-info);
    }
    .text {
      flex: 1;
      color: var(--color-text);
      font-size: 0.88rem;
    }
    .title {
      font-weight: 650;
    }
    .message {
      color: var(--color-text-muted);
      margin-top: 2px;
    }
    button {
      border: 0;
      background: none;
      color: var(--color-text-subtle);
      cursor: pointer;
      padding: 0;
    }
    @keyframes slide {
      from {
        opacity: 0;
        transform: translateY(8px);
      }
    }
  `,
  template: `
    @for (toast of toasts.toasts(); track toast.id) {
      <div class="toast" [class]="toast.tone" role="status" aria-live="polite">
        <app-icon [name]="icons[toast.tone]" [size]="20" />
        <div class="text">
          <p class="title">{{ toast.title }}</p>
          @if (toast.message) {
            <p class="message">{{ toast.message }}</p>
          }
        </div>
        <button type="button" aria-label="Dismiss" (click)="toasts.dismiss(toast.id)">
          <app-icon name="x" [size]="16" />
        </button>
      </div>
    }
  `,
})
export class ToastContainer {
  protected readonly toasts = inject(ToastService);
  protected readonly icons = ICONS;
}
