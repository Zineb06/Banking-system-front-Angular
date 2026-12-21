import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { DatePipe, Location } from '@angular/common';
import { RouterLink } from '@angular/router';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TransactionApi } from '@core/api/transaction.api';
import { AuthService } from '@core/auth/auth.service';
import { toApiError } from '@core/http/api-error';
import { Transaction } from '@core/models/banking.models';
import { MyAccountsStore } from '@core/state/my-accounts.store';
import { TransferMonitor } from '@core/state/transfer-monitor';
import { Alert } from '@shared/components/alert/alert';
import { CopyButton } from '@shared/components/copy-button/copy-button';
import { Icon } from '@shared/components/icon/icon';
import { OtpDialog } from '@shared/components/otp-dialog/otp-dialog';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Panel } from '@shared/components/panel/panel';
import { SagaTimeline } from '@shared/components/saga-timeline/saga-timeline';
import { Spinner } from '@shared/components/spinner/spinner';
import { StatusBadge } from '@shared/components/status-badge/status-badge';
import { AccountNumberPipe } from '@shared/pipes/account-number.pipe';
import { EnumLabelPipe } from '@shared/pipes/enum-label.pipe';
import { MoneyPipe } from '@shared/pipes/money.pipe';

/** GET /transactions/{id}: the transfer, its saga steps and, if needed, OTP verification. */
@Component({
  selector: 'app-transaction-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    RouterLink,
    Alert,
    CopyButton,
    Icon,
    OtpDialog,
    PageHeader,
    Panel,
    SagaTimeline,
    Spinner,
    StatusBadge,
    AccountNumberPipe,
    EnumLabelPipe,
    MoneyPipe,
  ],
  templateUrl: './transaction-detail.html',
  styles: `
    .back {
      justify-self: start;
      margin-bottom: calc(var(--space-4) * -1);
    }
    .layout {
      display: grid;
      grid-template-columns: 1.1fr 0.9fr;
      gap: var(--space-4);
      align-items: start;
    }
    .hero {
      display: grid;
      gap: var(--space-2);
    }
    .amount {
      font-size: 2.2rem;
      font-weight: 700;
      letter-spacing: -0.03em;
    }
    @media (max-width: 900px) {
      .layout {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class TransactionDetail {
  /** Route parameter. */
  readonly id = input.required<string>();

  private readonly api = inject(TransactionApi);
  private readonly monitor = inject(TransferMonitor);
  private readonly location = inject(Location);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);
  protected readonly myAccounts = inject(MyAccountsStore);

  protected readonly transaction = rxResource({
    params: () => this.id(),
    stream: ({ params }) => this.api.get(params),
  });
  protected readonly error = computed(() => {
    const error = this.transaction.error();
    return error ? toApiError(error) : null;
  });
  protected readonly otpOpen = signal(false);
  protected readonly canVerify = computed(
    () =>
      this.transaction.hasValue() &&
      this.transaction.value().status === 'PENDING_VERIFICATION' &&
      this.auth.isCustomer(),
  );

  constructor() {
    // keep following a transfer that is still in the fraud check
    effect(() => {
      const current = this.transaction.hasValue() ? this.transaction.value() : undefined;
      if (current?.status === 'PROCESSING' || current?.status === 'PENDING') {
        untracked(() => this.follow(current.id));
      }
    });
  }

  protected back(): void {
    this.location.back();
  }

  protected onVerified(transaction: Transaction): void {
    this.otpOpen.set(false);
    this.transaction.set(transaction);
    this.monitor.record(transaction, true);
  }

  private follow(id: string): void {
    this.monitor
      .follow(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((latest) => {
        // ignore a poll that outlived a navigation to another transfer
        if (latest.id === this.id() && latest.status !== 'PROCESSING') this.transaction.set(latest);
      });
  }
}
