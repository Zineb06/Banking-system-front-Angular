import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Loading indicator. With a label it becomes a centred block for a whole section. */
@Component({
  selector: 'app-spinner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'status', '[class.block]': '!!label()' },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: var(--space-3);
      color: var(--color-text-muted);
      font-size: 0.88rem;
    }
    :host(.block) {
      display: flex;
      justify-content: center;
      padding: var(--space-8) var(--space-4);
    }
    .ring {
      width: var(--size);
      height: var(--size);
      border: 2px solid var(--color-border-strong);
      border-top-color: var(--color-primary);
      border-radius: 50%;
      animation: spin 0.7s linear infinite;
    }
    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
  `,
  template: `
    <span class="ring" [style.--size.px]="size()" aria-hidden="true"></span>
    @if (label()) {
      <span>{{ label() }}</span>
    } @else {
      <span class="sr-only">Loading</span>
    }
  `,
})
export class Spinner {
  readonly label = input('');
  readonly size = input(18);
}
