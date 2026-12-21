import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { TransactionApi } from '@core/api/transaction.api';
import { ApiError } from '@core/http/api-error';
import { Transaction, TransferRequest } from '@core/models/banking.models';
import { MyAccountsStore } from '@core/state/my-accounts.store';
import { TransferMonitor } from '@core/state/transfer-monitor';
import { Alert } from '@shared/components/alert/alert';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { Icon } from '@shared/components/icon/icon';
import { OtpDialog } from '@shared/components/otp-dialog/otp-dialog';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Panel } from '@shared/components/panel/panel';
import { SagaTimeline } from '@shared/components/saga-timeline/saga-timeline';
import { Spinner } from '@shared/components/spinner/spinner';
import { StatusBadge } from '@shared/components/status-badge/status-badge';
import { AccountNumberPipe } from '@shared/pipes/account-number.pipe';
import { MoneyPipe } from '@shared/pipes/money.pipe';
import { TransferForm } from './transfer-form';

/** Send money, then watch the saga run: fraud check, OTP if flagged, credit or refund. */
@Component({
  selector: 'app-transfers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    Alert,
    EmptyState,
    Icon,
    OtpDialog,
    PageHeader,
    Panel,
    SagaTimeline,
    Spinner,
    StatusBadge,
    AccountNumberPipe,
    MoneyPipe,
    TransferForm,
  ],
  templateUrl: './transfers.html',
  styleUrl: './transfers.scss',
})
export class Transfers {
  /** ?from=<account number> preselects the sending account. */
  readonly from = input<string>();

  protected readonly accounts = inject(MyAccountsStore);
  private readonly api = inject(TransactionApi);
  private readonly monitor = inject(TransferMonitor);
  private readonly destroyRef = inject(DestroyRef);
  private readonly form = viewChild(TransferForm);

  protected readonly sending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly active = signal<Transaction | null>(null);
  protected readonly otpOpen = signal(false);
  private watching?: Subscription;

  protected send(request: TransferRequest): void {
    this.sending.set(true);
    this.error.set(null);
    this.api
      .transfer(request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (transaction) => {
          this.sending.set(false);
          this.form()?.reset();
          this.monitor.record(transaction);
          this.track(transaction);
        },
        error: (error: ApiError) => {
          this.sending.set(false);
          this.error.set(error.message);
        },
      });
  }

  protected onVerified(transaction: Transaction): void {
    this.otpOpen.set(false);
    this.active.set(transaction);
    this.monitor.record(transaction, true);
  }

  protected dismiss(): void {
    this.watching?.unsubscribe();
    this.active.set(null);
  }

  /** Follows the saga; opens the OTP dialog as soon as the fraud check asks for it. */
  private track(transaction: Transaction): void {
    this.active.set(transaction);
    this.watching?.unsubscribe();
    this.watching = this.monitor
      .follow(transaction.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((latest) => {
        this.active.set(latest);
        if (latest.status === 'PENDING_VERIFICATION') this.otpOpen.set(true);
      });
  }
}
