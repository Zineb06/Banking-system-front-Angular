import {
  ChangeDetectionStrategy,
  Component,
  Signal,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { LowerCasePipe } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Account, TransferRequest } from '@core/models/banking.models';
import { FormField } from '@shared/components/form-field/form-field';
import { Spinner } from '@shared/components/spinner/spinner';
import { AccountNumberPipe } from '@shared/pipes/account-number.pipe';
import { EnumLabelPipe } from '@shared/pipes/enum-label.pipe';
import { MoneyPipe } from '@shared/pipes/money.pipe';
import {
  accountNumberValidator,
  differentFrom,
  maxFrom,
  moneyValidator,
} from '@shared/utils/form-validators';

/** The transfer form. Validates what the backend will refuse before sending it. */
@Component({
  selector: 'app-transfer-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    LowerCasePipe,
    FormField,
    Spinner,
    AccountNumberPipe,
    EnumLabelPipe,
    MoneyPipe,
  ],
  styles: `
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin-top: var(--space-1);
    }
    .chip {
      padding: 4px 10px;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-full);
      background: var(--color-surface);
      font-size: 0.78rem;
      cursor: pointer;
    }
    .chip:hover {
      border-color: var(--color-primary);
      color: var(--color-primary);
    }
    .amount-wrap {
      position: relative;
    }
    .amount-wrap .currency {
      position: absolute;
      left: 12px;
      top: 50%;
      transform: translateY(-50%);
      color: var(--color-text-muted);
    }
    .amount-wrap .input {
      padding-left: 28px;
      font-size: 1.1rem;
      font-weight: 600;
    }
  `,
  template: `
    <form class="form-grid" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <app-form-field
        label="From"
        for="from"
        [control]="form.controls.senderAccountNumber"
        [hint]="sender() ? 'Available: ' + (sender()!.balance | money) : ''"
      >
        <select id="from" class="select" formControlName="senderAccountNumber">
          @for (account of accounts(); track account.id) {
            <option [value]="account.accountNumber">
              {{ account.accountType | enumLabel }} ·
              {{ account.accountNumber | accountNumber: 'masked' }} · {{ account.balance | money }}
            </option>
          }
        </select>
      </app-form-field>

      <app-form-field
        label="To account number"
        for="to"
        [control]="form.controls.receiverAccountNumber"
        [messages]="{ pattern: 'Enter the 12-digit account number.' }"
      >
        <input
          id="to"
          class="input mono"
          formControlName="receiverAccountNumber"
          inputmode="numeric"
          maxlength="12"
          placeholder="12 digits"
          autocomplete="off"
        />
        @if (otherOwnAccounts().length) {
          <div class="chips">
            @for (account of otherOwnAccounts(); track account.id) {
              <button
                type="button"
                class="chip"
                (click)="form.controls.receiverAccountNumber.setValue(account.accountNumber)"
              >
                My {{ account.accountType | enumLabel | lowercase }}
                {{ account.accountNumber | accountNumber: 'masked' }}
              </button>
            }
          </div>
        }
      </app-form-field>

      <app-form-field
        label="Amount"
        for="amount"
        [control]="form.controls.amount"
        [messages]="{ min: 'The amount must be positive.' }"
      >
        <div class="amount-wrap">
          <span class="currency">€</span>
          <input
            id="amount"
            class="input"
            formControlName="amount"
            type="number"
            min="0.01"
            step="0.01"
            inputmode="decimal"
            placeholder="0.00"
          />
        </div>
      </app-form-field>

      <app-form-field
        label="Description"
        for="description"
        [optional]="true"
        [control]="form.controls.description"
      >
        <input
          id="description"
          class="input"
          formControlName="description"
          maxlength="255"
          placeholder="What is it for?"
        />
      </app-form-field>

      <button
        type="submit"
        class="btn btn-primary btn-block"
        [disabled]="busy() || !accounts().length"
      >
        @if (busy()) {
          <app-spinner [size]="14" />
        }
        Send {{ amountPreview() }}
      </button>
    </form>
  `,
})
export class TransferForm {
  /** Accounts money can leave from (ACTIVE ones). */
  readonly accounts = input.required<Account[]>();
  /** All the customer's accounts, to suggest them as receivers. */
  readonly ownAccounts = input<Account[]>([]);
  readonly initialSender = input<string>();
  readonly busy = input(false);
  readonly submitted = output<TransferRequest>();

  private readonly money = new MoneyPipe();

  protected readonly form = inject(FormBuilder).nonNullable.group({
    senderAccountNumber: ['', Validators.required],
    receiverAccountNumber: [
      '',
      [Validators.required, accountNumberValidator, differentFrom('senderAccountNumber')],
    ],
    amount: [null as number | null, [Validators.required, Validators.min(0.01), moneyValidator]],
    description: ['', Validators.maxLength(255)],
  });

  private readonly senderNumber: Signal<string> = toSignal(
    this.form.controls.senderAccountNumber.valueChanges,
    {
      initialValue: '',
    },
  );
  private readonly amount = toSignal(this.form.controls.amount.valueChanges, {
    initialValue: null,
  });

  protected readonly sender: Signal<Account | undefined> = computed(() =>
    this.accounts().find((a) => a.accountNumber === this.senderNumber()),
  );
  protected readonly otherOwnAccounts = computed(() =>
    this.ownAccounts().filter(
      (a) => a.accountNumber !== this.senderNumber() && a.status === 'ACTIVE',
    ),
  );
  protected readonly amountPreview = computed(() => {
    const amount = Number(this.amount());
    return amount > 0 ? this.money.transform(amount) : 'money';
  });

  constructor() {
    // added here, not in the group definition: validators run as soon as a control is created,
    // and `sender` does not exist yet at that point
    this.form.controls.amount.addValidators(maxFrom(() => this.sender()?.balance ?? null));

    // pick the requested (or first) sender once accounts are known
    effect(() => {
      const accounts = this.accounts();
      const control = this.form.controls.senderAccountNumber;
      if (accounts.some((a) => a.accountNumber === control.value)) return;
      const preferred =
        accounts.find((a) => a.accountNumber === this.initialSender()) ?? accounts[0];
      control.setValue(preferred?.accountNumber ?? '');
    });
    // receiver and amount rules depend on the sender
    this.form.controls.senderAccountNumber.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.form.controls.receiverAccountNumber.updateValueAndValidity();
      this.form.controls.amount.updateValueAndValidity();
    });
  }

  /** Clears amount, receiver and description after a transfer was accepted. */
  reset(): void {
    this.form.reset({ senderAccountNumber: this.form.controls.senderAccountNumber.value });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { senderAccountNumber, receiverAccountNumber, amount, description } =
      this.form.getRawValue();
    this.submitted.emit({
      senderAccountNumber,
      receiverAccountNumber: receiverAccountNumber.trim(),
      amount: Number(amount),
      description: description.trim() || undefined,
    });
  }
}
