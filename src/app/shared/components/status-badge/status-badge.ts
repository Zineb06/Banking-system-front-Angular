import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { enumLabel } from '@shared/pipes/enum-label.pipe';
import { statusTone } from '@shared/utils/status-tone';

/** Coloured pill for any backend status: account, transaction, payment or audit outcome. */
@Component({
  selector: 'app-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'tone()' },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 10px;
      border-radius: var(--radius-full);
      font-size: 0.74rem;
      font-weight: 650;
      white-space: nowrap;
    }
    :host::before {
      content: '';
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: currentColor;
    }
    :host(.success) {
      color: var(--color-success);
      background: var(--color-success-soft);
    }
    :host(.warning) {
      color: var(--color-warning);
      background: var(--color-warning-soft);
    }
    :host(.danger) {
      color: var(--color-danger);
      background: var(--color-danger-soft);
    }
    :host(.info) {
      color: var(--color-info);
      background: var(--color-info-soft);
    }
    :host(.neutral) {
      color: var(--color-neutral);
      background: var(--color-neutral-soft);
    }
  `,
  template: `{{ label() }}`,
})
export class StatusBadge {
  readonly status = input.required<string>();

  protected readonly tone = computed(() => statusTone(this.status()));
  protected readonly label = computed(() => enumLabel(this.status()));
}
