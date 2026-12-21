import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CreatePaymentRequest, PaymentOrder } from '@core/models/banking.models';
import { apiUrl } from '../http/api-url';

/**
 * payment-service, PaymentController (/api/v1/payments).
 * POST /webhook is for Razorpay only (HMAC signature, no Keycloak token).
 */
@Injectable({ providedIn: 'root' })
export class PaymentApi {
  private readonly http = inject(HttpClient);

  /** CUSTOMER. Creates a Razorpay order in EUR; open Checkout with the returned key and order id. 201. */
  createOrder(request: CreatePaymentRequest): Observable<PaymentOrder> {
    return this.http.post<PaymentOrder>(apiUrl('/payments/create-order'), request);
  }
}
