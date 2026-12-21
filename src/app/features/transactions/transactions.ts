import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TRANSACTION_STATUSES, TransactionStatus } from '@core/models/banking.models';
import { MyAccountsStore } from '@core/state/my-accounts.store';
import { MyTransactionsStore } from '@core/state/my-transactions.store';
import { Alert } from '@shared/components/alert/alert';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { Icon } from '@shared/components/icon/icon';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Panel } from '@shared/components/panel/panel';
import { Spinner } from '@shared/components/spinner/spinner';
import { TransactionTable } from '@shared/components/transaction-table/transaction-table';
import { AccountNumberPipe } from '@shared/pipes/account-number.pipe';
import { EnumLabelPipe } from '@shared/pipes/enum-label.pipe';
import { MoneyPipe } from '@shared/pipes/money.pipe';

/** Every transfer sent from the customer's accounts, with filters. */
@Component({
  selector: 'app-transactions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    Alert,
    EmptyState,
    Icon,
    PageHeader,
    Panel,
    Spinner,
    TransactionTable,
    AccountNumberPipe,
    EnumLabelPipe,
    MoneyPipe,
  ],
  styles: `
    .filters {
      display: grid;
      grid-template-columns: 2fr 1fr 1fr;
      gap: var(--space-3);
      padding: 0 var(--space-6) var(--space-4);
    }
    .search {
      position: relative;
    }
    .search app-icon {
      position: absolute;
      left: 12px;
      top: 50%;
      transform: translateY(-50%);
      color: var(--color-text-subtle);
    }
    .search .input {
      padding-left: 38px;
    }
    @media (max-width: 720px) {
      .filters {
        grid-template-columns: 1fr;
      }
    }
  `,
  template: `
    <div class="page">
      <app-page-header
        eyebrow="Transactions"
        title="Transfer history"
        description="Transfers sent from your accounts. Open one to see each step of its fraud check."
      >
        <button
          actions
          type="button"
          class="btn btn-secondary"
          [disabled]="store.isLoading()"
          (click)="store.reload()"
        >
          <app-icon name="refresh" [size]="16" /> Refresh
        </button>
        <a actions routerLink="/transfers" class="btn btn-primary"
          ><app-icon name="send" [size]="16" /> Send money</a
        >
      </app-page-header>

      @if (store.error(); as error) {
        <app-alert tone="danger" title="Transfers could not be loaded">{{
          error.message
        }}</app-alert>
      }

      <app-panel
        [title]="filtered().length + ' transfers'"
        [subtitle]="'Completed total ' + (completedTotal() | money)"
        [flush]="true"
      >
        <div class="filters">
          <label class="search">
            <span class="sr-only">Search</span>
            <app-icon name="search" [size]="16" />
            <input
              class="input"
              type="search"
              placeholder="Search description, account or reference"
              [ngModel]="query()"
              (ngModelChange)="query.set($event)"
            />
          </label>
          <label>
            <span class="sr-only">Account</span>
            <select class="select" [ngModel]="account()" (ngModelChange)="account.set($event)">
              <option value="">All accounts</option>
              @for (a of accounts.accounts(); track a.id) {
                <option [value]="a.accountNumber">
                  {{ a.accountType | enumLabel }} {{ a.accountNumber | accountNumber: 'masked' }}
                </option>
              }
            </select>
          </label>
          <label>
            <span class="sr-only">Status</span>
            <select class="select" [ngModel]="status()" (ngModelChange)="status.set($event)">
              <option value="">All statuses</option>
              @for (s of statuses; track s) {
                <option [value]="s">{{ s | enumLabel }}</option>
              }
            </select>
          </label>
        </div>

        @if (store.isLoading() && !store.transactions().length) {
          <app-spinner label="Loading transfers…" />
        } @else if (filtered().length) {
          <app-transaction-table [transactions]="filtered()" />
        } @else {
          <app-empty-state
            icon="list"
            [title]="store.transactions().length ? 'No transfer matches' : 'No transfers yet'"
            [message]="
              store.transactions().length
                ? 'Try other filters.'
                : 'Transfers you send will appear here.'
            "
          />
        }
      </app-panel>
    </div>
  `,
})
export class Transactions {
  protected readonly store = inject(MyTransactionsStore);
  protected readonly accounts = inject(MyAccountsStore);
  protected readonly statuses = TRANSACTION_STATUSES;

  protected readonly query = signal('');
  protected readonly account = signal('');
  protected readonly status = signal<TransactionStatus | ''>('');

  protected readonly filtered = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.store
      .transactions()
      .filter(
        (t) =>
          (!this.account() || t.senderAccountNumber === this.account()) &&
          (!this.status() || t.status === this.status()) &&
          (!query ||
            [
              t.description,
              t.receiverAccountNumber,
              t.senderAccountNumber,
              t.referenceNumber,
              t.id,
            ].some((field) => field?.toLowerCase().includes(query))),
      );
  });

  protected readonly completedTotal = computed(() =>
    this.filtered()
      .filter((t) => t.status === 'COMPLETED')
      .reduce((sum, t) => sum + t.amount, 0),
  );
}
