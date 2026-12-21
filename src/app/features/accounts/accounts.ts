import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { Router } from '@angular/router';
import { Account } from '@core/models/banking.models';
import { ToastService } from '@core/services/toast.service';
import { MyAccountsStore } from '@core/state/my-accounts.store';
import { AccountCard } from '@shared/components/account-card/account-card';
import { Alert } from '@shared/components/alert/alert';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { Icon } from '@shared/components/icon/icon';
import { Modal } from '@shared/components/modal/modal';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Spinner } from '@shared/components/spinner/spinner';
import { StatCard } from '@shared/components/stat-card/stat-card';
import { MoneyPipe } from '@shared/pipes/money.pipe';
import { OpenAccountForm } from './open-account/open-account-form';

/** The customer's accounts (GET /accounts/mine) and opening a new one. */
@Component({
  selector: 'app-accounts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AccountCard,
    Alert,
    EmptyState,
    Icon,
    Modal,
    PageHeader,
    Spinner,
    StatCard,
    OpenAccountForm,
  ],
  template: `
    <div class="page">
      <app-page-header
        eyebrow="Accounts"
        title="Your accounts"
        description="Balances, limits and status of every account you own."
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
        <button actions type="button" class="btn btn-primary" (click)="formOpen.set(true)">
          <app-icon name="plus" [size]="16" /> Open account
        </button>
      </app-page-header>

      @if (store.error(); as error) {
        <app-alert tone="danger" title="Accounts could not be loaded">{{
          error.message
        }}</app-alert>
      }

      <section class="grid-3">
        <app-stat-card label="Total balance" [value]="totalBalance()" icon="wallet" />
        <app-stat-card
          label="Active"
          [value]="store.activeAccounts().length"
          icon="check"
          tone="info"
        />
        <app-stat-card
          label="Blocked"
          [value]="blockedCount()"
          icon="ban"
          [tone]="blockedCount() ? 'danger' : 'neutral'"
          hint="Cannot send money"
        />
      </section>

      @if (store.isLoading() && !store.hasLoaded()) {
        <app-spinner label="Loading accounts…" />
      } @else if (store.accounts().length) {
        <section class="grid-3">
          @for (account of store.accounts(); track account.id) {
            <app-account-card [account]="account" />
          }
        </section>
      } @else if (!store.error()) {
        <div class="card">
          <app-empty-state
            icon="wallet"
            title="No account yet"
            message="Open a savings, current or fixed deposit account in a minute."
          >
            <button type="button" class="btn btn-primary" (click)="formOpen.set(true)">
              Open an account
            </button>
          </app-empty-state>
        </div>
      }
    </div>

    @if (formOpen()) {
      <app-modal
        title="Open a new account"
        subtitle="You become the owner of this account."
        [width]="620"
        (closed)="closeForm()"
      >
        <app-open-account-form (created)="onCreated($event)" (cancelled)="closeForm()" />
      </app-modal>
    }
  `,
})
export class Accounts {
  /** ?open=true opens the form directly (links from empty states). */
  readonly open = input<string>();

  protected readonly store = inject(MyAccountsStore);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);
  private readonly money = new MoneyPipe();

  protected readonly formOpen = linkedSignal(() => this.open() === 'true');
  protected readonly totalBalance = computed(() => this.money.transform(this.store.totalBalance()));
  protected readonly blockedCount = computed(
    () => this.store.accounts().filter((a) => a.status === 'BLOCKED').length,
  );

  protected onCreated(account: Account): void {
    this.store.add(account);
    this.closeForm();
    this.toasts.success('Account opened', `Account ${account.accountNumber} is ready to use.`);
  }

  protected closeForm(): void {
    this.formOpen.set(false);
    if (this.open()) void this.router.navigate([], { queryParams: {}, replaceUrl: true });
  }
}
