import { Injectable, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { forkJoin, map, of } from 'rxjs';
import { Transaction } from '@core/models/banking.models';
import { TransactionApi } from '../api/transaction.api';
import { toApiError } from '../http/api-error';
import { MyAccountsStore } from './my-accounts.store';

/**
 * Every transfer sent from the customer's accounts. The API only has a per-account
 * history, so this reads each account's and merges them, newest first.
 */
@Injectable({ providedIn: 'root' })
export class MyTransactionsStore {
  private readonly api = inject(TransactionApi);
  private readonly accounts = inject(MyAccountsStore);

  private readonly resource = rxResource({
    params: () => (this.accounts.hasLoaded() ? this.accounts.accountNumbers() : undefined),
    stream: ({ params: accountNumbers }) =>
      accountNumbers.length
        ? forkJoin(accountNumbers.map((n) => this.api.getHistory(n))).pipe(
            map((histories) => histories.flat().sort(newestFirst)),
          )
        : of([]),
  });

  readonly transactions = computed<Transaction[]>(() =>
    this.resource.hasValue() ? this.resource.value() : [],
  );
  readonly isLoading = computed(() => this.accounts.isLoading() || this.resource.isLoading());
  readonly error = computed(() => {
    const error = this.resource.error();
    return error ? toApiError(error) : null;
  });

  /** Transfers waiting for the customer's OTP. */
  readonly awaitingVerification = computed(() =>
    this.transactions().filter((t) => t.status === 'PENDING_VERIFICATION'),
  );
  /** Transfers the fraud check stopped and refunded. */
  readonly flagged = computed(() => this.transactions().filter((t) => t.status === 'FLAGGED'));

  /** Puts a fresh copy of a transfer in the list (after a transfer, a poll or an OTP check). */
  upsert(transaction: Transaction): void {
    this.resource.update((list = []) =>
      [transaction, ...list.filter((t) => t.id !== transaction.id)].sort(newestFirst),
    );
  }

  reload(): void {
    this.resource.reload();
  }
}

function newestFirst(a: Transaction, b: Transaction): number {
  return b.createdAt.localeCompare(a.createdAt);
}
