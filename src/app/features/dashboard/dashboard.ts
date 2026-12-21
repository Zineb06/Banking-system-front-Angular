import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { MyAccountsStore } from '@core/state/my-accounts.store';
import { MyTransactionsStore } from '@core/state/my-transactions.store';
import { AccountCard } from '@shared/components/account-card/account-card';
import { Alert } from '@shared/components/alert/alert';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { Icon } from '@shared/components/icon/icon';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Panel } from '@shared/components/panel/panel';
import { Spinner } from '@shared/components/spinner/spinner';
import { StatCard } from '@shared/components/stat-card/stat-card';
import { TransactionTable } from '@shared/components/transaction-table/transaction-table';
import { MoneyPipe } from '@shared/pipes/money.pipe';

/** Customer home: balances, transfers needing attention and recent activity. */
@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    AccountCard,
    Alert,
    EmptyState,
    Icon,
    PageHeader,
    Panel,
    Spinner,
    StatCard,
    TransactionTable,
    MoneyPipe,
  ],
  templateUrl: './dashboard.html',
})
export class Dashboard {
  protected readonly auth = inject(AuthService);
  protected readonly accounts = inject(MyAccountsStore);
  protected readonly transactions = inject(MyTransactionsStore);
  private readonly money = new MoneyPipe();

  protected readonly greeting = computed(() => {
    const hour = new Date().getHours();
    const part = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    return `${part}, ${this.auth.user()?.firstName || 'there'}`;
  });

  protected readonly totalBalance = computed(() =>
    this.money.transform(this.accounts.totalBalance()),
  );
  protected readonly recent = computed(() => this.transactions.transactions().slice(0, 6));
  protected readonly sentThisMonth = computed(() => {
    const month = new Date().toISOString().slice(0, 7);
    const total = this.transactions
      .transactions()
      .filter((t) => t.status === 'COMPLETED' && t.createdAt.startsWith(month))
      .reduce((sum, t) => sum + t.amount, 0);
    return this.money.transform(total);
  });
  protected readonly blockedCount = computed(
    () => this.accounts.accounts().filter((a) => a.status === 'BLOCKED').length,
  );
}
