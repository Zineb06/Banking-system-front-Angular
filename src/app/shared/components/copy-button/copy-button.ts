import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { Icon } from '../icon/icon';

/** Copies a value (ids, account numbers, references) to the clipboard. */
@Component({
  selector: 'app-copy-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  styles: `
    button {
      display: inline-grid;
      place-items: center;
      width: 26px;
      height: 26px;
      padding: 0;
      border: 0;
      border-radius: var(--radius-sm);
      background: none;
      color: var(--color-text-subtle);
      cursor: pointer;
      vertical-align: middle;
    }
    button:hover {
      background: var(--color-neutral-soft);
      color: var(--color-text);
    }
    .done {
      color: var(--color-success);
    }
  `,
  template: `
    <button
      type="button"
      [class.done]="copied()"
      [attr.aria-label]="'Copy ' + label()"
      [title]="copied() ? 'Copied' : 'Copy'"
      (click)="copy($event)"
    >
      <app-icon [name]="copied() ? 'check' : 'copy'" [size]="14" />
    </button>
  `,
})
export class CopyButton {
  readonly value = input.required<string>();
  readonly label = input('value');

  protected readonly copied = signal(false);

  protected async copy(event: Event): Promise<void> {
    event.stopPropagation();
    await navigator.clipboard.writeText(this.value());
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 1500);
  }
}
