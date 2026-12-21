import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { DatePipe, Location } from '@angular/common';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { AccountApi } from '@core/api/account.api';
import { TransactionApi } from '@core/api/transaction.api';
import { AuthService } from '@core/auth/auth.service';
import { ApiError, toApiError } from '@core/http/api-error';
import { ToastService } from '@core/services/toast.service';
import { MyAccountsStore } from '@core/state/my-accounts.store';
import { Alert } from '@shared/components/alert/alert';
import { ConfirmDialog } from '@shared/components/confirm-dialog/confirm-dialog';
import { CopyButton } from '@shared/components/copy-button/copy-button';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { Icon } from '@shared/components/icon/icon';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Panel } from '@shared/components/panel/panel';
import { Spinner } from '@shared/components/spinner/spinner';
import { StatusBadge } from '@shared/components/status-badge/status-badge';
import { TransactionTable } from '@shared/components/transaction-table/transaction-table';
import { AccountNumberPipe } from '@shared/pipes/account-number.pipe';
import { EnumLabelPipe } from '@shared/pipes/enum-label.pipe';
import { MoneyPipe } from '@shared/pipes/money.pipe';

/**
 * One account: GET /accounts/{n}, /balance and /transactions/account/{n}.
 * Owners and admins can read it; only admins can block it.
 */
@Component({
  selector: 'app-account-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    RouterLink,
    Alert,
    ConfirmDialog,
    CopyButton,
    EmptyState,
    Icon,
    PageHeader,
    Panel,
    Spinner,
    StatusBadge,
    TransactionTable,
    AccountNumberPipe,
    EnumLabelPipe,
    MoneyPipe,
  ],
  templateUrl: './account-detail.html',
  styleUrl: './account-detail.scss',
})
export class AccountDetail {
  /** Route parameter. */
  readonly accountNumber = input.required<string>();

  private readonly accountApi = inject(AccountApi);
  private readonly transactionApi = inject(TransactionApi);
  private readonly myAccounts = inject(MyAccountsStore);
  private readonly toasts = inject(ToastService);
  private readonly location = inject(Location);
  protected readonly auth = inject(AuthService);

  protected readonly account = rxResource({
    params: () => this.accountNumber(),
    stream: ({ params }) => this.accountApi.get(params),
  });
  protected readonly history = rxResource({
    params: () => this.accountNumber(),
    stream: ({ params }) => this.transactionApi.getHistory(params),
  });

  protected readonly accountError = computed(() => errorOf(this.account.error()));
  protected readonly historyError = computed(() => errorOf(this.history.error()));
  protected readonly transactions = computed(() =>
    this.history.hasValue() ? this.history.value() : [],
  );
  protected readonly totalSent = computed(() =>
    this.transactions()
      .filter((t) => t.status === 'COMPLETED')
      .reduce((sum, t) => sum + t.amount, 0),
  );
  protected readonly isOwner = computed(
    () => this.account.hasValue() && this.account.value().ownerId === this.auth.user()?.id,
  );

  protected readonly refreshingBalance = signal(false);
  protected readonly confirmBlock = signal(false);
  protected readonly blocking = signal(false);

  protected back(): void {
    this.location.back();
  }

  /** GET /accounts/{n}/balance: the cheap way to get the latest balance. */
  protected refreshBalance(): void {
    this.refreshingBalance.set(true);
    this.accountApi.getBalance(this.accountNumber()).subscribe({
      next: (balance) => {
        this.account.update((account) => (account ? { ...account, balance } : account));
        this.refreshingBalance.set(false);
      },
      error: (error: ApiError) => {
        this.refreshingBalance.set(false);
        this.toasts.error('Balance not refreshed', error.message);
      },
    });
  }

  /** PUT /accounts/{n}/block (admin). */
  protected block(): void {
    this.blocking.set(true);
    this.accountApi.block(this.accountNumber()).subscribe({
      next: () => {
        this.blocking.set(false);
        this.confirmBlock.set(false);
        this.account.update((account) => (account ? { ...account, status: 'BLOCKED' } : account));
        this.myAccounts.reload();
        this.toasts.success('Account blocked', `${this.accountNumber()} can no longer send money.`);
      },
      error: (error: ApiError) => {
        this.blocking.set(false);
        this.toasts.error('Account not blocked', error.message);
      },
    });
  }
}

function errorOf(error: unknown): ApiError | null {
  return error ? toApiError(error) : null;
}
