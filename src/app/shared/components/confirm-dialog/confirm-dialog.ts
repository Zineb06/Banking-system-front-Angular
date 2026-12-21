import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Modal } from '../modal/modal';
import { Spinner } from '../spinner/spinner';

/** Asks before an action that cannot be undone. Extra content can be projected under the message. */
@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Modal, Spinner],
  template: `
    <app-modal [title]="title()" [width]="460" [dismissible]="!busy()" (closed)="cancelled.emit()">
      <p class="muted">{{ message() }}</p>
      <ng-content />
      <ng-container modal-footer>
        <button
          type="button"
          class="btn btn-secondary"
          [disabled]="busy()"
          (click)="cancelled.emit()"
        >
          {{ cancelLabel() }}
        </button>
        <button
          type="button"
          class="btn"
          [class.btn-danger]="danger()"
          [class.btn-primary]="!danger()"
          [disabled]="busy()"
          (click)="confirmed.emit()"
        >
          @if (busy()) {
            <app-spinner [size]="14" />
          }
          {{ confirmLabel() }}
        </button>
      </ng-container>
    </app-modal>
  `,
})
export class ConfirmDialog {
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input('Confirm');
  readonly cancelLabel = input('Cancel');
  readonly danger = input(false);
  readonly busy = input(false);
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
