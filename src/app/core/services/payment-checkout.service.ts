import { Injectable, signal } from '@angular/core';
import { environment } from '@env/environment';
import { CurrentUser, PaymentOrder } from '@core/models/banking.models';

export type CheckoutResult = 'paid' | 'dismissed';

export interface MockCheckoutRequest {
  order: PaymentOrder;
  resolve: (result: CheckoutResult) => void;
}

/** Minimal typing of the Razorpay Checkout script (https://checkout.razorpay.com/v1/checkout.js). */
interface RazorpayOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  prefill?: { name?: string; email?: string };
  handler: () => void;
  modal: { ondismiss: () => void };
}
type RazorpayConstructor = new (options: RazorpayOptions) => { open(): void };

const CHECKOUT_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

/**
 * Step 4 of the payment flow in PaymentService: show Razorpay Checkout for the order.
 * Payment status then reaches the backend through the webhook, not through the app.
 */
@Injectable({ providedIn: 'root' })
export class PaymentCheckoutService {
  private scriptLoading: Promise<RazorpayConstructor> | null = null;

  /** In mock mode, the open demo checkout (rendered by the payments page). */
  readonly mockRequest = signal<MockCheckoutRequest | null>(null);

  open(
    order: PaymentOrder,
    payer: CurrentUser | null,
    description?: string,
  ): Promise<CheckoutResult> {
    return environment.useMockBackend
      ? this.openMock(order)
      : this.openRazorpay(order, payer, description);
  }

  resolveMock(result: CheckoutResult): void {
    this.mockRequest()?.resolve(result);
    this.mockRequest.set(null);
  }

  private openMock(order: PaymentOrder): Promise<CheckoutResult> {
    return new Promise((resolve) => this.mockRequest.set({ order, resolve }));
  }

  private async openRazorpay(
    order: PaymentOrder,
    payer: CurrentUser | null,
    description?: string,
  ): Promise<CheckoutResult> {
    const Razorpay = await this.loadScript();
    return new Promise((resolve) => {
      new Razorpay({
        key: order.razorpayKeyId,
        order_id: order.razorpayOrderId,
        amount: Math.round(order.amount * 100), // in cents, as the order was created
        currency: order.currency,
        name: 'Banking System',
        description,
        prefill: { name: payer?.fullName, email: payer?.email },
        handler: () => resolve('paid'),
        modal: { ondismiss: () => resolve('dismissed') },
      }).open();
    });
  }

  private loadScript(): Promise<RazorpayConstructor> {
    this.scriptLoading ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = CHECKOUT_SCRIPT;
      script.onload = () =>
        resolve((window as unknown as { Razorpay: RazorpayConstructor }).Razorpay);
      script.onerror = () => {
        this.scriptLoading = null;
        reject(new Error('Razorpay Checkout could not be loaded.'));
      };
      document.body.appendChild(script);
    });
    return this.scriptLoading;
  }
}
