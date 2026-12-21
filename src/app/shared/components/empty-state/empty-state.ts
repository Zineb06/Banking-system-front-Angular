import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icon, IconName } from '../icon/icon';

/** What to show when a list is empty. A call to action can be projected. */
@Component({
  selector: 'app-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  styles: `
    :host {
      display: grid;
      justify-items: center;
      gap: var(--space-2);
      padding: var(--space-8) var(--space-4);
      text-align: center;
    }
    .icon-box {
      display: grid;
      place-items: center;
      width: 52px;
      height: 52px;
      margin-bottom: var(--space-2);
      border-radius: 50%;
      background: var(--color-neutral-soft);
      color: var(--color-text-muted);
    }
    h3 {
      font-size: 1rem;
      font-weight: 650;
    }
    p {
      max-width: 380px;
      color: var(--color-text-muted);
      font-size: 0.88rem;
    }
    .actions:not(:empty) {
      margin-top: var(--space-3);
    }
  `,
  template: `
    <span class="icon-box"><app-icon [name]="icon()" [size]="24" /></span>
    <h3>{{ title() }}</h3>
    @if (message()) {
      <p>{{ message() }}</p>
    }
    <div class="actions"><ng-content /></div>
  `,
})
export class EmptyState {
  readonly title = input.required<string>();
  readonly message = input('');
  readonly icon = input<IconName>('info');
}
