import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MockDatabase } from '@core/mock/mock-database';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { Modal } from '@shared/components/modal/modal';

/**
 * Mock mode only: the emails notification-service would have sent.
 * With the real backend they land in Mailpit (http://localhost:8025).
 */
@Component({
  selector: 'app-demo-inbox',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, EmptyState, Modal],
  styles: `
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--space-3);
    }
    li {
      padding: var(--space-4);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
    }
    .otp {
      display: inline-block;
      margin-top: var(--space-2);
      padding: 4px 12px;
      border-radius: var(--radius-sm);
      background: var(--color-primary-soft);
      color: var(--color-primary);
      font-family: var(--font-mono);
      font-size: 1.15rem;
      font-weight: 700;
      letter-spacing: 0.25em;
    }
  `,
  template: `
    <app-modal
      title="Demo inbox"
      subtitle="OTP emails sent by notification-service"
      [width]="560"
      (closed)="closed.emit()"
    >
      @if (db.mailbox().length) {
        <ul>
          @for (mail of db.mailbox(); track mail.id) {
            <li>
              <div class="row-between">
                <strong>{{ mail.subject }}</strong>
                <span class="subtle text-xs">{{ mail.sentAt | date: 'MMM d, HH:mm:ss' }}</span>
              </div>
              <p class="muted text-xs">To {{ mail.to }}</p>
              <p class="text-sm" style="margin-top: 6px">{{ mail.body }}</p>
              <span class="otp">{{ mail.otp }}</span>
            </li>
          }
        </ul>
      } @else {
        <app-empty-state
          icon="mail"
          title="No emails yet"
          message="When the fraud check flags a transfer, the one-time code appears here."
        />
      }
    </app-modal>
  `,
})
export class DemoInbox {
  protected readonly db = inject(MockDatabase);
  readonly closed = output<void>();
}
