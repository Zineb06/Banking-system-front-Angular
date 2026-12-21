import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Tone } from '@shared/utils/status-tone';
import { Icon, IconName } from '../icon/icon';

const TONE_ICONS: Record<Tone, IconName> = {
  success: 'check',
  warning: 'alert',
  danger: 'alert',
  info: 'info',
  neutral: 'info',
};

/** Inline message box. Body text and buttons are projected. */
@Component({
  selector: 'app-alert',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  host: { '[class]': 'tone()', role: 'alert' },
  styles: `
    :host {
      display: flex;
      gap: var(--space-3);
      padding: var(--space-4);
      border: 1px solid;
      border-radius: var(--radius-md);
      font-size: 0.88rem;
    }
    :host(.success) {
      color: var(--color-success);
      background: var(--color-success-soft);
      border-color: #bfe5cf;
    }
    :host(.warning) {
      color: var(--color-warning);
      background: var(--color-warning-soft);
      border-color: #f1d48e;
    }
    :host(.danger) {
      color: var(--color-danger);
      background: var(--color-danger-soft);
      border-color: #f5c2bd;
    }
    :host(.info),
    :host(.neutral) {
      color: var(--color-info);
      background: var(--color-info-soft);
      border-color: #c4d6f3;
    }
    .content {
      display: grid;
      gap: var(--space-1);
      color: var(--color-text);
      flex: 1;
      min-width: 0;
    }
    strong {
      font-weight: 650;
    }
  `,
  template: `
    <app-icon [name]="icon()" [size]="20" />
    <div class="content">
      @if (title()) {
        <strong>{{ title() }}</strong>
      }
      <div><ng-content /></div>
    </div>
  `,
})
export class Alert {
  readonly tone = input<Tone>('info');
  readonly title = input('');

  protected readonly icon = computed(() => TONE_ICONS[this.tone()]);
}
