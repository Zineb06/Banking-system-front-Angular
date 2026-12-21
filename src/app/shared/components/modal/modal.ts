import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Icon } from '../icon/icon';

/**
 * Dialog over the page. Render it with @if; it asks to close on Escape, on the
 * backdrop and on the × button (unless `dismissible` is false, e.g. while saving).
 * Buttons go in `[modal-footer]`.
 */
@Component({
  selector: 'app-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  host: { '(document:keydown.escape)': 'requestClose()' },
  styles: `
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 100;
      display: grid;
      place-items: center;
      padding: var(--space-4);
      background: rgb(8 24 19 / 50%);
      animation: fade 0.15s ease-out;
    }
    .dialog {
      width: min(100%, var(--width));
      max-height: calc(100vh - 2rem);
      overflow: auto;
      background: var(--color-surface);
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-lg);
      animation: rise 0.18s ease-out;
    }
    header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: var(--space-4);
      padding: var(--space-5) var(--space-6) 0;
    }
    h2 {
      font-size: 1.1rem;
      font-weight: 650;
    }
    .subtitle {
      margin-top: 2px;
      color: var(--color-text-muted);
      font-size: 0.86rem;
    }
    .body {
      padding: var(--space-5) var(--space-6);
    }
    footer:not(:empty) {
      display: flex;
      justify-content: flex-end;
      gap: var(--space-3);
      padding: 0 var(--space-6) var(--space-5);
    }
    @keyframes fade {
      from {
        opacity: 0;
      }
    }
    @keyframes rise {
      from {
        opacity: 0;
        transform: translateY(8px);
      }
    }
  `,
  template: `
    <div class="backdrop" (click)="requestClose()">
      <section
        class="dialog"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="title()"
        [style.--width.px]="width()"
        (click)="$event.stopPropagation()"
      >
        <header>
          <div>
            <h2>{{ title() }}</h2>
            @if (subtitle()) {
              <p class="subtitle">{{ subtitle() }}</p>
            }
          </div>
          @if (dismissible()) {
            <button
              type="button"
              class="btn btn-ghost btn-icon"
              aria-label="Close"
              (click)="requestClose()"
            >
              <app-icon name="x" />
            </button>
          }
        </header>
        <div class="body"><ng-content /></div>
        <footer><ng-content select="[modal-footer]" /></footer>
      </section>
    </div>
  `,
})
export class Modal {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly width = input(520);
  readonly dismissible = input(true);
  readonly closed = output<void>();

  protected requestClose(): void {
    if (this.dismissible()) this.closed.emit();
  }
}
