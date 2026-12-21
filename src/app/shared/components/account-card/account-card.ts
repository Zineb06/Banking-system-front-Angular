import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Account } from '@core/models/banking.models';
import { AccountNumberPipe } from '@shared/pipes/account-number.pipe';
import { EnumLabelPipe } from '@shared/pipes/enum-label.pipe';
import { MoneyPipe } from '@shared/pipes/money.pipe';
import { StatusBadge } from '../status-badge/status-badge';

/** Summary of one account that links to its detail page. */
@Component({
  selector: 'app-account-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AccountNumberPipe, EnumLabelPipe, MoneyPipe, StatusBadge],
  styles: `
    a {
      display: grid;
      gap: var(--space-4);
      padding: var(--space-5);
      color: inherit;
      text-decoration: none;
      transition:
        box-shadow 0.15s,
        transform 0.15s,
        border-color 0.15s;
    }
    a:hover {
      box-shadow: var(--shadow-md);
      transform: translateY(-1px);
      border-color: var(--color-border-strong);
    }
    .type {
      font-size: 0.74rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--color-text-muted);
    }
    .number {
      margin-top: 2px;
      font-family: var(--font-mono);
      letter-spacing: 0.06em;
    }
    .balance {
      font-size: 1.5rem;
      font-weight: 700;
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
    }
    .blocked {
      opacity: 0.75;
    }
  `,
  template: `
    @let a = account();
    <a
      class="card"
      [class.blocked]="a.status !== 'ACTIVE'"
      [routerLink]="['/accounts', a.accountNumber]"
    >
      <div class="row-between">
        <div>
          <p class="type">{{ a.accountType | enumLabel }}</p>
          <p class="number">{{ a.accountNumber | accountNumber }}</p>
        </div>
        <app-status-badge [status]="a.status" />
      </div>
      <div>
        <p class="muted text-sm">Available balance</p>
        <p class="balance">{{ a.balance | money }}</p>
      </div>
      <p class="muted text-xs">Daily limit {{ a.dailyTransactionLimit | money }}</p>
    </a>
  `,
})
export class AccountCard {
  readonly account = input.required<Account>();
}
