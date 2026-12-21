import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, switchMap, take, takeWhile, timer } from 'rxjs';
import {
  FINAL_TRANSACTION_STATUSES,
  Transaction,
  TransferRequest,
} from '@core/models/banking.models';
import { apiUrl } from '../http/api-url';

/** How the app follows a transfer while the saga runs (fraud check over Kafka). */
const POLL_INTERVAL_MS = 1500;
const POLL_MAX_ATTEMPTS = 20;

/** transaction-service, TransactionController (/api/v1/transactions). */
@Injectable({ providedIn: 'root' })
export class TransactionApi {
  private readonly http = inject(HttpClient);

  /**
   * CUSTOMER, from an account they own. Saga step 1: the amount is deducted at once
   * and the transfer comes back PROCESSING while fraud-detection-service checks it. 201.
   */
  transfer(request: TransferRequest): Observable<Transaction> {
    return this.http.post<Transaction>(apiUrl('/transactions/transfer'), request);
  }

  /** The customer who started it, or ADMIN. */
  get(transactionId: string): Observable<Transaction> {
    return this.http.get<Transaction>(apiUrl(`/transactions/${encodeURIComponent(transactionId)}`));
  }

  /** Transfers sent from the account, newest first. Owner or ADMIN. */
  getHistory(accountNumber: string): Observable<Transaction[]> {
    return this.http.get<Transaction[]>(
      apiUrl(`/transactions/account/${encodeURIComponent(accountNumber)}`),
    );
  }

  /**
   * CUSTOMER who started it, while PENDING_VERIFICATION.
   * Wrong OTP with attempts left: 400 { error, attemptsLeft }.
   * Expired OTP or last wrong attempt: 200 with the transfer FLAGGED (refunded; account blocked after 3 wrong).
   */
  verifyOtp(transactionId: string, otp: string): Observable<Transaction> {
    return this.http.post<Transaction>(
      apiUrl(`/transactions/${encodeURIComponent(transactionId)}/verify`),
      null,
      { params: new HttpParams().set('otp', otp) },
    );
  }

  /**
   * Emits the transfer each time it is read, until the saga stops moving it:
   * a final status, or PENDING_VERIFICATION (waiting for the person's OTP).
   */
  watch(transactionId: string): Observable<Transaction> {
    return timer(POLL_INTERVAL_MS, POLL_INTERVAL_MS).pipe(
      take(POLL_MAX_ATTEMPTS),
      switchMap(() => this.get(transactionId)),
      takeWhile((transaction) => !isSettledForNow(transaction), true),
    );
  }
}

export function isSettledForNow(transaction: Transaction): boolean {
  return (
    transaction.status === 'PENDING_VERIFICATION' ||
    FINAL_TRANSACTION_STATUSES.includes(transaction.status)
  );
}
