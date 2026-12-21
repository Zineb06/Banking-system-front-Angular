/** Mirrors payment-service: entity/PaymentStatus, dto/CreatePaymentRequest, dto/PaymentOrderResponse. */

export type PaymentStatus = 'CREATED' | 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';

/** POST /api/v1/payments/create-order */
export interface CreatePaymentRequest {
  accountNumber: string;
  amount: number;
  description?: string;
}

export interface PaymentOrder {
  paymentId: string;
  razorpayOrderId: string;
  amount: number;
  /** The backend creates orders in EUR. */
  currency: string;
  status: PaymentStatus;
  /** Public Razorpay key used to open Checkout for this order. */
  razorpayKeyId: string;
}

/**
 * The payment service has no "list my payments" endpoint, so the app keeps the
 * orders created from this browser, with the context the response does not carry.
 */
export interface PaymentOrderRecord extends PaymentOrder {
  accountNumber: string;
  description: string | null;
  createdAt: string;
}
