import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Title block at the top of every page. Buttons go in the projected `[actions]` slot:
 * <app-page-header title="Accounts"><button actions class="btn btn-primary">…</button></app-page-header>
 */
@Component({
  selector: 'app-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: var(--space-4);
      flex-wrap: wrap;
    }
    .eyebrow {
      margin-bottom: var(--space-1);
      color: var(--color-primary);
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }
    h1 {
      font-size: clamp(1.5rem, 2.4vw, 1.9rem);
      font-weight: 700;
    }
    .description {
      margin-top: var(--space-1);
      max-width: 640px;
      color: var(--color-text-muted);
    }
    .actions {
      display: flex;
      gap: var(--space-2);
      flex-wrap: wrap;
    }
  `,
  template: `
    <div>
      @if (eyebrow()) {
        <p class="eyebrow">{{ eyebrow() }}</p>
      }
      <h1>{{ title() }}</h1>
      @if (description()) {
        <p class="description">{{ description() }}</p>
      }
    </div>
    <div class="actions"><ng-content select="[actions]" /></div>
  `,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly eyebrow = input('');
  readonly description = input('');
}
