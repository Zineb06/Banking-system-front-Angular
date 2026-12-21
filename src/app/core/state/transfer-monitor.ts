import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Transaction } from '@core/models/banking.models';
import { TransactionApi, isSettledForNow } from '../api/transaction.api';
import { ToastService } from '../services/toast.service';
import { MyAccountsStore } from './my-accounts.store';
import { MyTransactionsStore } from './my-transactions.store';

/**
 * Follows a transfer through the saga and keeps the shared stores in step:
 * the transfer list gets each new state, balances reload when money moved.
 */
@Injectable({ providedIn: 'root' })
export class TransferMonitor {
  private readonly api = inject(TransactionApi);
  private readonly accounts = inject(MyAccountsStore);
  private readonly transactions = inject(MyTransactionsStore);
  private readonly toasts = inject(ToastService);

  /** Polls the transfer until the saga settles (final, or waiting for an OTP). */
  follow(transactionId: string): Observable<Transaction> {
    return this.api.watch(transactionId).pipe(
      tap((transaction) => {
        this.transactions.upsert(transaction);
        if (isSettledForNow(transaction)) this.announce(transaction);
      }),
    );
  }

  /** Records a transfer that just changed (created, or answered by the OTP check). */
  record(transaction: Transaction, announce = false): void {
    this.transactions.upsert(transaction);
    this.accounts.reload();
    if (announce) this.announce(transaction);
  }

  private announce(transaction: Transaction): void {
    switch (transaction.status) {
      case 'COMPLETED':
        this.accounts.reload();
        this.toasts.success(
          'Transfer completed',
          `The money reached ${transaction.receiverAccountNumber}.`,
        );
        break;
      case 'PENDING_VERIFICATION':
        this.toasts.warning(
          'Verification needed',
          'The fraud check flagged this transfer. Enter the code we emailed you.',
        );
        break;
      case 'FLAGGED':
        this.accounts.reload();
        this.toasts.error(
          'Transfer cancelled',
          'Verification failed. The amount was refunded to your account.',
        );
        break;
      case 'FAILED':
        this.accounts.reload();
        this.toasts.error('Transfer failed', transaction.failureReason ?? undefined);
        break;
    }
  }
}
