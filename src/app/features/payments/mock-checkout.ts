import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PaymentCheckoutService } from '@core/services/payment-checkout.service';
import { Alert } from '@shared/components/alert/alert';
import { Modal } from '@shared/components/modal/modal';
import { MoneyPipe } from '@shared/pipes/money.pipe';

/** Mock mode stand-in for the Razorpay Checkout window. */
@Component({
  selector: 'app-mock-checkout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alert, Modal, MoneyPipe],
  styles: `
    .amount {
      margin: var(--space-2) 0 var(--space-4);
      font-size: 2rem;
      font-weight: 700;
      text-align: center;
    }
  `,
  template: `
    @if (checkout.mockRequest(); as request) {
      <app-modal
        title="Razorpay Checkout (demo)"
        [subtitle]="'Order ' + request.order.razorpayOrderId"
        [width]="420"
        (closed)="checkout.resolveMock('dismissed')"
      >
        <p class="amount">{{ request.order.amount | money: request.order.currency }}</p>
        <app-alert tone="info">
          With the real backend, Razorpay's own window opens here and the payment result reaches
          payment-service through its signed webhook.
        </app-alert>
        <ng-container modal-footer>
          <button
            type="button"
            class="btn btn-secondary"
            (click)="checkout.resolveMock('dismissed')"
          >
            Cancel
          </button>
          <button type="button" class="btn btn-primary" (click)="checkout.resolveMock('paid')">
            Pay now
          </button>
        </ng-container>
      </app-modal>
    }
  `,
})
export class MockCheckout {
  protected readonly checkout = inject(PaymentCheckoutService);
}
