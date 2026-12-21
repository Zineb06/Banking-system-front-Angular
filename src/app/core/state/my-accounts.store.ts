import { Injectable, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Account } from '@core/models/banking.models';
import { AccountApi } from '../api/account.api';
import { AuthService } from '../auth/auth.service';
import { toApiError } from '../http/api-error';

/** The signed-in customer's accounts (GET /accounts/mine), shared by every customer page. */
@Injectable({ providedIn: 'root' })
export class MyAccountsStore {
  private readonly api = inject(AccountApi);
  private readonly auth = inject(AuthService);

  private readonly resource = rxResource({
    // idle unless a customer is signed in; reloads when the user changes
    params: () => (this.auth.isCustomer() ? this.auth.user()?.id : undefined),
    stream: () => this.api.getMine(),
  });

  readonly accounts = computed<Account[]>(() =>
    this.resource.hasValue() ? this.resource.value() : [],
  );
  readonly isLoading = this.resource.isLoading;
  readonly hasLoaded = computed(() => this.resource.hasValue());
  readonly error = computed(() => {
    const error = this.resource.error();
    return error ? toApiError(error) : null;
  });

  /** Accounts money can leave from (deductBalance requires ACTIVE). */
  readonly activeAccounts = computed(() => this.accounts().filter((a) => a.status === 'ACTIVE'));
  readonly totalBalance = computed(() =>
    this.accounts().reduce((sum, account) => sum + account.balance, 0),
  );
  readonly accountNumbers = computed(() => this.accounts().map((a) => a.accountNumber));

  find(accountNumber: string): Account | undefined {
    return this.accounts().find((a) => a.accountNumber === accountNumber);
  }

  isMine(accountNumber: string): boolean {
    return this.accountNumbers().includes(accountNumber);
  }

  /** Adds a just-created account without waiting for a reload. */
  add(account: Account): void {
    this.resource.update((accounts) => [...(accounts ?? []), account]);
  }

  reload(): void {
    this.resource.reload();
  }
}
