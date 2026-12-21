import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Transaction } from '@core/models/banking.models';
import { Icon, IconName } from '../icon/icon';

type StepState = 'done' | 'current' | 'warning' | 'danger' | 'upcoming';

interface Step {
  title: string;
  detail: string;
  state: StepState;
  time?: string | null;
}

const STATE_ICONS: Record<StepState, IconName> = {
  done: 'check',
  current: 'clock',
  warning: 'alert',
  danger: 'x',
  upcoming: 'clock',
};

/**
 * Where a transfer is in the backend saga:
 * deduct sender → fraud check → (OTP verification) → credit receiver | refund sender.
 */
@Component({
  selector: 'app-saga-timeline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, Icon],
  styles: `
    ol {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
    }
    li {
      position: relative;
      display: grid;
      grid-template-columns: 32px 1fr;
      gap: var(--space-3);
      padding-bottom: var(--space-5);
    }
    li:last-child {
      padding-bottom: 0;
    }
    li:not(:last-child)::after {
      content: '';
      position: absolute;
      left: 15px;
      top: 34px;
      bottom: 4px;
      width: 2px;
      background: var(--color-border);
    }
    li.done:not(:last-child)::after {
      background: var(--color-primary);
    }
    .dot {
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: var(--color-neutral-soft);
      color: var(--color-text-subtle);
    }
    .done .dot {
      background: var(--color-primary);
      color: #fff;
    }
    .current .dot {
      background: var(--color-info-soft);
      color: var(--color-info);
      animation: pulse 1.4s ease-in-out infinite;
    }
    .warning .dot {
      background: var(--color-warning-soft);
      color: var(--color-warning);
    }
    .danger .dot {
      background: var(--color-danger-soft);
      color: var(--color-danger);
    }
    .title {
      font-weight: 600;
      padding-top: 5px;
    }
    .upcoming .title {
      color: var(--color-text-muted);
    }
    .detail {
      color: var(--color-text-muted);
      font-size: 0.84rem;
    }
    @keyframes pulse {
      50% {
        box-shadow: 0 0 0 6px rgb(31 95 191 / 12%);
      }
    }
  `,
  template: `
    <ol>
      @for (step of steps(); track step.title) {
        <li [class]="step.state">
          <span class="dot"
            ><app-icon [name]="icons[step.state]" [size]="16" [strokeWidth]="2.2"
          /></span>
          <div>
            <p class="title">{{ step.title }}</p>
            <p class="detail">
              {{ step.detail }}
              @if (step.time) {
                · {{ step.time | date: 'MMM d, HH:mm:ss' }}
              }
            </p>
          </div>
        </li>
      }
    </ol>
  `,
})
export class SagaTimeline {
  readonly transaction = input.required<Transaction>();

  protected readonly icons = STATE_ICONS;
  protected readonly steps = computed(() => buildSteps(this.transaction()));
}

function buildSteps(t: Transaction): Step[] {
  const initiated: Step = {
    title: 'Transfer initiated',
    detail: 'Amount deducted from the sending account',
    state: 'done',
    time: t.createdAt,
  };

  switch (t.status) {
    case 'PENDING':
    case 'PROCESSING':
      return [
        initiated,
        {
          title: 'Fraud check',
          detail: 'Velocity, amount and balance rules are running',
          state: 'current',
        },
        { title: 'Receiver credited', detail: 'Once the check is clean', state: 'upcoming' },
      ];
    case 'PENDING_VERIFICATION':
      return [
        initiated,
        {
          title: 'Suspicious activity detected',
          detail: 'A one-time code was emailed to the account holder',
          state: 'warning',
        },
        {
          title: 'Waiting for OTP',
          detail: 'Enter the code to release the transfer',
          state: 'current',
        },
        { title: 'Receiver credited', detail: 'After a correct code', state: 'upcoming' },
      ];
    case 'COMPLETED':
      return [
        initiated,
        {
          title: 'Fraud check passed',
          detail: 'Cleared automatically or verified by OTP',
          state: 'done',
        },
        {
          title: 'Receiver credited',
          detail: 'Transfer completed',
          state: 'done',
          time: t.completedAt,
        },
      ];
    case 'FLAGGED':
      return [
        initiated,
        {
          title: 'Suspicious activity detected',
          detail: 'OTP verification was required',
          state: 'warning',
        },
        {
          title: 'Verification failed',
          detail: 'Code expired or entered wrongly too many times',
          state: 'danger',
        },
        {
          title: 'Amount refunded',
          detail: 'Saga compensation returned the money to the sender',
          state: 'done',
          time: t.completedAt,
        },
      ];
    case 'FAILED':
      return [
        initiated,
        {
          title: 'Transfer failed',
          detail: t.failureReason ?? 'The transfer could not be completed',
          state: 'danger',
        },
      ];
  }
}
