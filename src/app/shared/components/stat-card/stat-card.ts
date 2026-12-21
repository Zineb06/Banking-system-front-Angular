import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Tone } from '@shared/utils/status-tone';
import { Icon, IconName } from '../icon/icon';

/** A single figure with a label, for summary rows. */
@Component({
  selector: 'app-stat-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  host: { class: 'card' },
  styles: `
    :host {
      display: flex;
      gap: var(--space-4);
      align-items: flex-start;
      padding: var(--space-5);
    }
    .icon-box {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: var(--radius-md);
      background: var(--color-primary-soft);
      color: var(--color-primary);
    }
    .icon-box.warning {
      background: var(--color-warning-soft);
      color: var(--color-warning);
    }
    .icon-box.danger {
      background: var(--color-danger-soft);
      color: var(--color-danger);
    }
    .icon-box.info {
      background: var(--color-info-soft);
      color: var(--color-info);
    }
    .icon-box.neutral {
      background: var(--color-neutral-soft);
      color: var(--color-neutral);
    }
    .label {
      color: var(--color-text-muted);
      font-size: 0.84rem;
    }
    .value {
      margin-top: 2px;
      font-size: 1.45rem;
      font-weight: 700;
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
    }
    .hint {
      margin-top: 2px;
      color: var(--color-text-subtle);
      font-size: 0.78rem;
    }
  `,
  template: `
    <span class="icon-box" [class]="tone()"><app-icon [name]="icon()" [size]="20" /></span>
    <div>
      <p class="label">{{ label() }}</p>
      <p class="value">{{ value() }}</p>
      @if (hint()) {
        <p class="hint">{{ hint() }}</p>
      }
    </div>
  `,
})
export class StatCard {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly icon = input<IconName>('activity');
  readonly hint = input('');
  readonly tone = input<Tone>('success');
}
