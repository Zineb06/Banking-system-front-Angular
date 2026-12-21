import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Account, CreateAccountRequest } from '@core/models/banking.models';
import { apiUrl } from '../http/api-url';

/**
 * account-service, AccountController (/api/v1/accounts).
 * PUT /{n}/deduct and /{n}/credit are service-to-service only (denied at the gateway).
 */
@Injectable({ providedIn: 'root' })
export class AccountApi {
  private readonly http = inject(HttpClient);

  /** CUSTOMER: the caller becomes the owner. 201. */
  create(request: CreateAccountRequest): Observable<Account> {
    return this.http.post<Account>(apiUrl('/accounts'), request);
  }

  /** The accounts of the signed-in customer, oldest first. */
  getMine(): Observable<Account[]> {
    return this.http.get<Account[]>(apiUrl('/accounts/mine'));
  }

  /** Owner or ADMIN. */
  get(accountNumber: string): Observable<Account> {
    return this.http.get<Account>(apiUrl(`/accounts/${encodeURIComponent(accountNumber)}`));
  }

  /** Owner or ADMIN. */
  getBalance(accountNumber: string): Observable<number> {
    return this.http.get<number>(apiUrl(`/accounts/${encodeURIComponent(accountNumber)}/balance`));
  }

  /** ADMIN. Answers with a plain-text confirmation. */
  block(accountNumber: string): Observable<string> {
    return this.http.put(
      apiUrl(`/accounts/${encodeURIComponent(accountNumber)}/block`),
      null,
      { responseType: 'text' },
    );
  }
}
