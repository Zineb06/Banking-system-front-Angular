import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { Transaction } from '@core/models/banking.models';
import { AccountNumberPipe } from '@shared/pipes/account-number.pipe';
import { MoneyPipe } from '@shared/pipes/money.pipe';
import { ShortIdPipe } from '@shared/pipes/short-id.pipe';
import { StatusBadge } from '../status-badge/status-badge';

/** Transfers as a table; a row opens the transfer's detail page. */
@Component({
  selector: 'app-transaction-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, AccountNumberPipe, MoneyPipe, ShortIdPipe, StatusBadge],
  styles: `
    .description {
      font-weight: 600;
    }
    .route {
      white-space: nowrap;
    }
    .arrow {
      margin: 0 4px;
      color: var(--color-text-subtle);
    }
    @media (max-width: 720px) {
      .hide-sm {
        display: none;
      }
    }
  `,
  template: `
    <div class="table-wrapper">
      <table class="table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Description</th>
            @if (!compact()) {
              <th class="hide-sm">From → To</th>
            }
            <th>Status</th>
            <th class="num">Amount</th>
          </tr>
        </thead>
        <tbody>
          @for (t of transactions(); track t.id) {
            <tr class="row-link" tabindex="0" (click)="open(t)" (keydown.enter)="open(t)">
              <td class="muted text-sm">
                {{ t.createdAt | date: 'MMM d, y' }}<br />{{ t.createdAt | date: 'HH:mm' }}
              </td>
              <td>
                <p class="description">{{ t.description || 'Transfer' }}</p>
                <p class="subtle text-xs mono">Ref {{ t.referenceNumber | shortId }}</p>
              </td>
              @if (!compact()) {
                <td class="hide-sm route mono">
                  {{ t.senderAccountNumber | accountNumber: 'masked' }}<span class="arrow">→</span
                  >{{ t.receiverAccountNumber | accountNumber: 'masked' }}
                </td>
              }
              <td><app-status-badge [status]="t.status" /></td>
              <td class="num strong">{{ -t.amount | money }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class TransactionTable {
  readonly transactions = input.required<Transaction[]>();
  /** Hides the account columns, e.g. inside an account's own page. */
  readonly compact = input(false);

  private readonly router = inject(Router);

  protected open(transaction: Transaction): void {
    void this.router.navigate(['/transactions', transaction.id]);
  }
}
