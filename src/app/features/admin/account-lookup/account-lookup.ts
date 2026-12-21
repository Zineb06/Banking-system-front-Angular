import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { forkJoin, map } from 'rxjs';
import { AuditApi } from '@core/api/audit.api';
import { toApiError } from '@core/http/api-error';
import { AuditEvent } from '@core/models/banking.models';
import { Alert } from '@shared/components/alert/alert';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { Icon } from '@shared/components/icon/icon';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Panel } from '@shared/components/panel/panel';
import { Spinner } from '@shared/components/spinner/spinner';
import { StatusBadge } from '@shared/components/status-badge/status-badge';
import { AccountNumberPipe } from '@shared/pipes/account-number.pipe';
import { EnumLabelPipe } from '@shared/pipes/enum-label.pipe';
import { LookupForm } from '../lookup-form';

interface AccountActivity {
  accountNumber: string;
  lastAction: string;
  lastOutcome: AuditEvent['outcome'];
  lastAt: string;
}

/**
 * Accounts by number. account-service only lists an owner's own accounts, so the
 * admin view finds accounts through the audit trail (opened, blocked) or by number.
 */
@Component({
  selector: 'app-account-lookup',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    RouterLink,
    Alert,
    EmptyState,
    Icon,
    PageHeader,
    Panel,
    Spinner,
    StatusBadge,
    AccountNumberPipe,
    EnumLabelPipe,
    LookupForm,
  ],
  template: `
    <div class="page">
      <app-page-header
        eyebrow="Administration"
        title="Account lookup"
        description="Open any account to see its balance, owner and transfers, or to block it."
      />

      <app-panel title="Open by identifier" subtitle="Account number (12 digits) or transaction id">
        <app-lookup-form />
      </app-panel>

      <app-panel
        title="Account activity"
        subtitle="Accounts recently opened or blocked, from the audit trail"
        [flush]="true"
      >
        <button
          panel-actions
          type="button"
          class="btn btn-ghost btn-sm"
          [disabled]="activity.isLoading()"
          (click)="activity.reload()"
        >
          <app-icon name="refresh" [size]="14" /> Refresh
        </button>
        @if (error(); as error) {
          <div style="padding: 0 var(--space-6) var(--space-6)">
            <app-alert tone="danger">{{ error.message }}</app-alert>
          </div>
        } @else if (activity.isLoading() && !rows().length) {
          <app-spinner label="Loading activity…" />
        } @else if (rows().length) {
          <div class="table-wrapper">
            <table class="table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Last event</th>
                  <th>Outcome</th>
                  <th>When</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (row of rows(); track row.accountNumber) {
                  <tr>
                    <td class="mono">{{ row.accountNumber | accountNumber }}</td>
                    <td>{{ row.lastAction | enumLabel }}</td>
                    <td><app-status-badge [status]="row.lastOutcome" /></td>
                    <td class="muted text-sm">{{ row.lastAt | date: 'MMM d, y, HH:mm' }}</td>
                    <td class="num">
                      <a
                        class="btn btn-secondary btn-sm"
                        [routerLink]="['/accounts', row.accountNumber]"
                        >Open</a
                      >
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <app-empty-state
            icon="wallet"
            title="No account activity"
            message="Opened and blocked accounts appear here."
          />
        }
      </app-panel>
    </div>
  `,
})
export class AccountLookup {
  private readonly api = inject(AuditApi);

  protected readonly activity = rxResource({
    stream: () =>
      forkJoin([
        this.api.search({ action: 'ACCOUNT_CREATED', size: 100 }),
        this.api.search({ action: 'ACCOUNT_BLOCKED', size: 100 }),
      ]).pipe(map(([created, blocked]) => latestPerAccount([...created, ...blocked]))),
  });

  protected readonly rows = computed(() => (this.activity.hasValue() ? this.activity.value() : []));
  protected readonly error = computed(() => {
    const error = this.activity.error();
    return error ? toApiError(error) : null;
  });
}

function latestPerAccount(events: AuditEvent[]): AccountActivity[] {
  const byAccount = new Map<string, AccountActivity>();
  for (const event of events) {
    if (!event.resourceId || !/^\d{12}$/.test(event.resourceId)) continue;
    const current = byAccount.get(event.resourceId);
    if (!current || event.occurredAt > current.lastAt) {
      byAccount.set(event.resourceId, {
        accountNumber: event.resourceId,
        lastAction: event.action,
        lastOutcome: event.outcome,
        lastAt: event.occurredAt,
      });
    }
  }
  return [...byAccount.values()].sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}
