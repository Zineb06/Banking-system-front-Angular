import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AuditEvent, AuditSearchQuery } from '@core/models/banking.models';
import { apiUrl } from '../http/api-url';

/** audit-service, AuditController (/api/v1/audit). ADMIN only. */
@Injectable({ providedIn: 'root' })
export class AuditApi {
  private readonly http = inject(HttpClient);

  /** Newest first. Filters are exact matches; page is 0-based, size at most 200. */
  search(query: AuditSearchQuery = {}): Observable<AuditEvent[]> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        params = params.set(key, String(value).trim());
      }
    }
    return this.http.get<AuditEvent[]>(apiUrl('/audit/events'), { params });
  }
}
