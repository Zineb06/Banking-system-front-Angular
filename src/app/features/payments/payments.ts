import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PaymentApi } from '@core/api/payment.api';
import { AuthService } from '@core/auth/auth.service';
import { ApiError } from '@core/http/api-error';
import { PaymentOrder } from '@core/models/banking.models';
import { PaymentCheckoutService } from '@core/services/payment-checkout.service';
import { ToastService } from '@core/services/toast.service';
import { MyAccountsStore } from '@core/state/my-accounts.store';
import { PaymentOrdersStore } from '@core/state/payment-orders.store';
import { Alert } from '@shared/components/alert/alert';
import { CopyButton } from '@shared/components/copy-button/copy-button';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { FormField } from '@shared/components/form-field/form-field';
import { Icon } from '@shared/components/icon/icon';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Panel } from '@shared/components/panel/panel';
import { Spinner } from '@shared/components/spinner/spinner';
import { StatusBadge } from '@shared/components/status-badge/status-badge';
import { AccountNumberPipe } from '@shared/pipes/account-number.pipe';
import { EnumLabelPipe } from '@shared/pipes/enum-label.pipe';
import { MoneyPipe } from '@shared/pipes/money.pipe';
import { moneyValidator } from '@shared/utils/form-validators';
import { MockCheckout } from './mock-checkout';

/**
 * Add money to an account by card: POST /payments/create-order, then Razorpay Checkout.
 * The final status reaches payment-service through the Razorpay webhook.
 */
@Component({
  selector: 'app-payments',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    Alert,
    CopyButton,
    EmptyState,
    FormField,
    Icon,
    PageHeader,
    Panel,
    Spinner,
    StatusBadge,
    AccountNumberPipe,
    EnumLabelPipe,
    MoneyPipe,
    MockCheckout,
  ],
  templateUrl: './payments.html',
  styles: `
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
      gap: var(--space-4);
      align-items: start;
    }
    .steps {
      display: grid;
      gap: var(--space-2);
      margin: 0;
      padding-left: 1.1rem;
      color: var(--color-text-muted);
      font-size: 0.84rem;
    }
    @media (max-width: 960px) {
      .layout {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class Payments {
  /** ?account=<number> preselects the account to pay into. */
  readonly account = input<string>();

  protected readonly accounts = inject(MyAccountsStore);
  protected readonly orders = inject(PaymentOrdersStore);
  private readonly api = inject(PaymentApi);
  private readonly checkout = inject(PaymentCheckoutService);
  private readonly auth = inject(AuthService);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly creating = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    accountNumber: ['', Validators.required],
    amount: [
      null as number | null,
      [Validators.required, Validators.min(1), Validators.max(500_000), moneyValidator],
    ],
    description: ['', Validators.maxLength(255)],
  });

  constructor() {
    effect(() => {
      const accounts = this.accounts.accounts();
      const control = this.form.controls.accountNumber;
      if (accounts.some((a) => a.accountNumber === control.value)) return;
      const preferred = accounts.find((a) => a.accountNumber === this.account()) ?? accounts[0];
      control.setValue(preferred?.accountNumber ?? '');
    });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { accountNumber, amount, description } = this.form.getRawValue();
    const request = {
      accountNumber,
      amount: Number(amount),
      description: description.trim() || undefined,
    };

    this.creating.set(true);
    this.error.set(null);
    this.api
      .createOrder(request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (order) => {
          this.creating.set(false);
          this.orders.add({
            ...order,
            accountNumber,
            description: request.description ?? null,
            createdAt: new Date().toISOString(),
          });
          this.form.reset({ accountNumber });
          void this.pay(order);
        },
        error: (error: ApiError) => {
          this.creating.set(false);
          this.error.set(error.message);
        },
      });
  }

  /** Opens Checkout for an order (new, or created earlier and not paid). */
  protected async pay(order: PaymentOrder): Promise<void> {
    try {
      const result = await this.checkout.open(order, this.auth.user(), 'Account top-up');
      if (result === 'paid') {
        // confirmed to the backend by the webhook; shown as pending until then
        this.orders.setStatus(order.paymentId, 'PENDING');
        this.toasts.success(
          'Payment submitted',
          'Your account is credited once Razorpay confirms the payment.',
        );
      } else {
        this.toasts.info('Payment not completed', 'You can resume it from the order list.');
      }
    } catch (error) {
      this.toasts.error('Checkout unavailable', error instanceof Error ? error.message : undefined);
    }
  }
}
