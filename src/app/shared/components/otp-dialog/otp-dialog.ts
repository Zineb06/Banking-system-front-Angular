import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { environment } from '@env/environment';
import { TransactionApi } from '@core/api/transaction.api';
import { ApiError } from '@core/http/api-error';
import { MockDatabase } from '@core/mock/mock-database';
import { OTP_RULES, Transaction, WrongOtpResponse } from '@core/models/banking.models';
import { AccountNumberPipe } from '@shared/pipes/account-number.pipe';
import { MoneyPipe } from '@shared/pipes/money.pipe';
import { otpValidator } from '@shared/utils/form-validators';
import { Alert } from '../alert/alert';
import { Modal } from '../modal/modal';
import { Spinner } from '../spinner/spinner';

/**
 * POST /transactions/{id}/verify for a PENDING_VERIFICATION transfer.
 * Emits the transfer as the backend returns it: COMPLETED after a right code,
 * FLAGGED (refunded, and the account blocked after 3 wrong codes) otherwise.
 */
@Component({
  selector: 'app-otp-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Alert, Modal, Spinner, AccountNumberPipe, MoneyPipe],
  styles: `
    .summary {
      display: grid;
      gap: 2px;
      margin-bottom: var(--space-4);
      padding: var(--space-4);
      border-radius: var(--radius-md);
      background: var(--color-surface-muted);
      text-align: center;
    }
    .amount {
      font-size: 1.6rem;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    .otp-input {
      width: 100%;
      height: 60px;
      text-align: center;
      font-family: var(--font-mono);
      font-size: 1.8rem;
      letter-spacing: 0.5em;
      padding-left: 0.5em;
    }
    .demo {
      margin-top: var(--space-2);
      text-align: center;
      color: var(--color-text-muted);
      font-size: 0.8rem;
    }
    .demo strong {
      font-family: var(--font-mono);
      color: var(--color-primary);
      letter-spacing: 0.15em;
    }
    form {
      display: grid;
      gap: var(--space-4);
    }
  `,
  template: `
    @let t = transaction();
    <app-modal
      title="Confirm it’s you"
      [subtitle]="'Enter the ' + rules.length + '-digit code we emailed to the account holder.'"
      [width]="460"
      [dismissible]="!verifying()"
      (closed)="closed.emit()"
    >
      <div class="summary">
        <span class="muted text-sm">Transfer flagged by the fraud check</span>
        <span class="amount">{{ t.amount | money }}</span>
        <span class="muted text-sm mono">to {{ t.receiverAccountNumber | accountNumber }}</span>
      </div>

      <form [formGroup]="form" (ngSubmit)="verify()" novalidate>
        @if (error()) {
          <app-alert tone="danger">{{ error() }}</app-alert>
        }
        <div>
          <label class="sr-only" for="otp">One-time code</label>
          <input
            id="otp"
            class="input otp-input"
            formControlName="otp"
            inputmode="numeric"
            autocomplete="one-time-code"
            [maxlength]="rules.length"
            placeholder="••••••"
            autofocus
          />
          @if (demoCode()) {
            <p class="demo">
              Demo inbox code: <strong>{{ demoCode() }}</strong>
            </p>
          }
        </div>
        <p class="muted text-xs">
          The code expires {{ rules.expiresInMinutes }} minutes after it was sent. After
          {{ rules.maxAttempts }} wrong codes the transfer is cancelled, the money refunded, and the
          account blocked.
        </p>
        <div class="form-actions">
          <button
            type="button"
            class="btn btn-secondary"
            [disabled]="verifying()"
            (click)="closed.emit()"
          >
            Later
          </button>
          <button type="submit" class="btn btn-primary" [disabled]="verifying() || form.invalid">
            @if (verifying()) {
              <app-spinner [size]="14" />
            }
            Verify transfer
          </button>
        </div>
      </form>
    </app-modal>
  `,
})
export class OtpDialog {
  readonly transaction = input.required<Transaction>();
  /** The transfer after the backend decided (COMPLETED or FLAGGED). */
  readonly verified = output<Transaction>();
  readonly closed = output<void>();

  private readonly api = inject(TransactionApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);

  protected readonly rules = OTP_RULES;
  protected readonly verifying = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    otp: ['', [Validators.required, otpValidator]],
  });

  /** Mock mode only: the code from the demo inbox, so the flow can be tried end to end. */
  protected readonly demoCode = computed(() => {
    if (!environment.useMockBackend) return null;
    const mail = this.injector
      .get(MockDatabase)
      .mailbox()
      .find((m) => m.transactionId === this.transaction().id);
    return mail?.otp ?? null;
  });

  protected verify(): void {
    if (this.form.invalid) return;
    this.verifying.set(true);
    this.error.set(null);
    this.api
      .verifyOtp(this.transaction().id, this.form.controls.otp.value)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (transaction) => this.verified.emit(transaction),
        error: (error: ApiError) => {
          this.verifying.set(false);
          this.form.reset();
          this.error.set(wrongOtpMessage(error) ?? error.message);
        },
      });
  }
}

function wrongOtpMessage(error: ApiError): string | null {
  const body = error.body as Partial<WrongOtpResponse> | null;
  if (error.status !== 400 || typeof body?.attemptsLeft !== 'number') return null;
  const left = body.attemptsLeft;
  return `Wrong code. ${left} attempt${left === 1 ? '' : 's'} left before the transfer is cancelled and the account blocked.`;
}
