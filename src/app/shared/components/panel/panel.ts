import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Card with a header. Header buttons go in `[panel-actions]`, a footer in `[panel-footer]`.
 * Use `flush` for content that touches the edges, such as tables.
 */
@Component({
  selector: 'app-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'card' },
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-3);
      padding: var(--space-5) var(--space-6) 0;
      flex-wrap: wrap;
    }
    h2 {
      font-size: 1.02rem;
      font-weight: 650;
    }
    .subtitle {
      margin-top: 2px;
      color: var(--color-text-muted);
      font-size: 0.84rem;
    }
    .body {
      padding: var(--space-5) var(--space-6) var(--space-6);
      flex: 1;
    }
    .body.flush {
      padding: var(--space-4) 0 0;
    }
    footer:not(:empty) {
      padding: var(--space-4) var(--space-6);
      border-top: 1px solid var(--color-border);
    }
  `,
  template: `
    @if (title()) {
      <header>
        <div>
          <h2>{{ title() }}</h2>
          @if (subtitle()) {
            <p class="subtitle">{{ subtitle() }}</p>
          }
        </div>
        <div class="row"><ng-content select="[panel-actions]" /></div>
      </header>
    }
    <div class="body" [class.flush]="flush()"><ng-content /></div>
    <footer><ng-content select="[panel-footer]" /></footer>
  `,
})
export class Panel {
  readonly title = input('');
  readonly subtitle = input('');
  readonly flush = input(false);
}
