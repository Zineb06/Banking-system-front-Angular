import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AccountApi } from '@core/api/account.api';
import { AuthService } from '@core/auth/auth.service';
import { ApiError } from '@core/http/api-error';
import { ACCOUNT_TYPES, Account, AccountType } from '@core/models/banking.models';
import { Alert } from '@shared/components/alert/alert';
import { FormField } from '@shared/components/form-field/form-field';
import { Spinner } from '@shared/components/spinner/spinner';
import { EnumLabelPipe } from '@shared/pipes/enum-label.pipe';
import { moneyValidator, phoneValidator } from '@shared/utils/form-validators';

const TYPE_DESCRIPTIONS: Record<AccountType, string> = {
  SAVINGS: 'Daily limit €100,000',
  CURRENT: 'Daily limit €500,000',
  FIXED_DEPOSIT: 'Daily limit €500,000',
};

/** POST /api/v1/accounts. The signed-in customer becomes the owner. */
@Component({
  selector: 'app-open-account-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Alert, FormField, Spinner, EnumLabelPipe],
  styles: `
    .types {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: var(--space-2);
    }
    .type {
      display: grid;
      gap: 2px;
      padding: var(--space-3);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      cursor: pointer;
    }
    .type:has(input:checked) {
      border-color: var(--color-primary);
      background: var(--color-primary-soft);
      box-shadow: 0 0 0 1px var(--color-primary);
    }
    .type input {
      position: absolute;
      opacity: 0;
      pointer-events: none;
    }
    .type strong {
      font-size: 0.88rem;
    }
    @media (max-width: 560px) {
      .types {
        grid-template-columns: 1fr;
      }
    }
  `,
  template: `
    <form class="form-grid" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      @if (error()) {
        <app-alert tone="danger" title="The account was not opened">{{ error() }}</app-alert>
      }

      <div class="stack-sm">
        <span class="strong text-sm">Account type</span>
        <div class="types" role="radiogroup" aria-label="Account type">
          @for (type of accountTypes; track type) {
            <label class="type">
              <input type="radio" formControlName="accountType" [value]="type" />
              <strong>{{ type | enumLabel }}</strong>
              <span class="muted text-xs">{{ typeDescriptions[type] }}</span>
            </label>
          }
        </div>
      </div>

      <div class="form-grid-2">
        <app-form-field
          label="Account holder"
          for="holder"
          [control]="form.controls.accountHolderName"
        >
          <input
            id="holder"
            class="input"
            formControlName="accountHolderName"
            autocomplete="name"
          />
        </app-form-field>
        <app-form-field
          label="Phone"
          for="phone"
          [control]="form.controls.phone"
          [messages]="{ pattern: 'Enter a valid phone number.' }"
        >
          <input
            id="phone"
            class="input"
            formControlName="phone"
            type="tel"
            autocomplete="tel"
            placeholder="+33 6 12 34 56 78"
          />
        </app-form-field>
        <app-form-field
          class="span-2"
          label="Email"
          for="email"
          [control]="form.controls.email"
          hint="Used for one-time codes when a transfer needs verification. One account per email."
        >
          <input
            id="email"
            class="input"
            formControlName="email"
            type="email"
            autocomplete="email"
          />
        </app-form-field>
        <app-form-field
          class="span-2"
          label="Initial deposit (EUR)"
          for="deposit"
          [control]="form.controls.initialDeposit"
          [messages]="{ min: 'The initial deposit must be positive.' }"
        >
          <input
            id="deposit"
            class="input"
            formControlName="initialDeposit"
            type="number"
            min="0.01"
            step="0.01"
            inputmode="decimal"
          />
        </app-form-field>
      </div>

      <div class="form-actions">
        <button
          type="button"
          class="btn btn-secondary"
          [disabled]="saving()"
          (click)="cancelled.emit()"
        >
          Cancel
        </button>
        <button type="submit" class="btn btn-primary" [disabled]="saving()">
          @if (saving()) {
            <app-spinner [size]="14" />
          }
          Open account
        </button>
      </div>
    </form>
  `,
})
export class OpenAccountForm {
  readonly created = output<Account>();
  readonly cancelled = output<void>();

  private readonly api = inject(AccountApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly user = inject(AuthService).user();

  protected readonly accountTypes = ACCOUNT_TYPES;
  protected readonly typeDescriptions = TYPE_DESCRIPTIONS;
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    accountType: ['SAVINGS' as AccountType, Validators.required],
    accountHolderName: [
      this.user?.fullName ?? '',
      [Validators.required, Validators.maxLength(120)],
    ],
    email: [this.user?.email ?? '', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, phoneValidator]],
    initialDeposit: [
      null as number | null,
      [Validators.required, Validators.min(0.01), moneyValidator],
    ],
  });

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { initialDeposit, ...rest } = this.form.getRawValue();
    this.saving.set(true);
    this.error.set(null);
    this.api
      .create({
        ...rest,
        accountHolderName: rest.accountHolderName.trim(),
        initialDeposit: Number(initialDeposit),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (account) => this.created.emit(account),
        error: (error: ApiError) => {
          this.saving.set(false);
          this.error.set(error.message);
        },
      });
  }
}
