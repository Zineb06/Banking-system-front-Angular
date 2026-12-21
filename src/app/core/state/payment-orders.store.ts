import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { PaymentOrderRecord, PaymentStatus } from '@core/models/banking.models';
import { AuthService } from '../auth/auth.service';

/**
 * Payment orders created from this browser. payment-service has no endpoint to list
 * payments, and their final status only reaches it through the Razorpay webhook.
 */
@Injectable({ providedIn: 'root' })
export class PaymentOrdersStore {
  private readonly auth = inject(AuthService);
  private readonly storageKey = computed(() => {
    const userId = this.auth.user()?.id;
    return userId ? `banking.payment-orders.${userId}` : null;
  });

  readonly orders = signal<PaymentOrderRecord[]>([]);

  constructor() {
    // load the signed-in user's orders, and nobody else's
    effect(() => this.orders.set(this.read(this.storageKey())));
  }

  add(order: PaymentOrderRecord): void {
    this.write([order, ...this.orders()]);
  }

  setStatus(paymentId: string, status: PaymentStatus): void {
    this.write(this.orders().map((o) => (o.paymentId === paymentId ? { ...o, status } : o)));
  }

  private read(key: string | null): PaymentOrderRecord[] {
    if (!key) return [];
    try {
      return JSON.parse(localStorage.getItem(key) ?? '[]') as PaymentOrderRecord[];
    } catch {
      return [];
    }
  }

  private write(orders: PaymentOrderRecord[]): void {
    this.orders.set(orders);
    const key = this.storageKey();
    if (key) localStorage.setItem(key, JSON.stringify(orders));
  }
}
