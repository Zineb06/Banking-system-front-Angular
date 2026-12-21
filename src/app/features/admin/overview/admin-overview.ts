import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuditApi } from '@core/api/audit.api';
import { AuthService } from '@core/auth/auth.service';
import { toApiError } from '@core/http/api-error';
import { AUDIT_MAX_PAGE_SIZE, AuditEvent } from '@core/models/banking.models';
import { Alert } from '@shared/components/alert/alert';
import { AuditEventDialog } from '@shared/components/audit-event-dialog/audit-event-dialog';
import { AuditTable } from '@shared/components/audit-table/audit-table';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { Icon } from '@shared/components/icon/icon';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Panel } from '@shared/components/panel/panel';
import { Spinner } from '@shared/components/spinner/spinner';
import { StatCard } from '@shared/components/stat-card/stat-card';
import { LookupForm } from '../lookup-form';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Admin home: security signals computed from the latest audit events. */
@Component({
  selector: 'app-admin-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    RouterLink,
    Alert,
    AuditEventDialog,
    AuditTable,
    EmptyState,
    Icon,
    PageHeader,
    Panel,
    Spinner,
    StatCard,
    LookupForm,
  ],
  templateUrl: './admin-overview.html',
  styles: `
    .layout {
      display: grid;
      grid-template-columns: 1.3fr 0.7fr;
      gap: var(--space-4);
      align-items: start;
    }
    .blocked {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
    }
    .blocked li {
      display: flex;
      justify-content: space-between;
      gap: var(--space-3);
      padding: var(--space-3) 0;
      border-bottom: 1px solid var(--color-border);
    }
    .blocked li:last-child {
      border-bottom: 0;
    }
    @media (max-width: 960px) {
      .layout {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class AdminOverview {
  private readonly api = inject(AuditApi);
  protected readonly auth = inject(AuthService);
  protected readonly selected = signal<AuditEvent | null>(null);

  /** The latest page the API allows; enough for an at-a-glance view. */
  protected readonly recent = rxResource({
    stream: () => this.api.search({ size: AUDIT_MAX_PAGE_SIZE }),
  });

  protected readonly events = computed(() => (this.recent.hasValue() ? this.recent.value() : []));
  protected readonly error = computed(() => {
    const error = this.recent.error();
    return error ? toApiError(error) : null;
  });
  protected readonly last24h = computed(() => {
    const since = Date.now() - DAY_MS;
    return this.events().filter((e) => new Date(e.occurredAt).getTime() >= since);
  });
  protected readonly denied = computed(() => this.events().filter((e) => e.outcome === 'DENIED'));
  protected readonly failedOtps = computed(() =>
    this.events().filter((e) => e.action === 'OTP_VERIFICATION' && e.outcome === 'FAILURE'),
  );
  protected readonly refunds = computed(() =>
    this.events().filter((e) => e.action === 'TRANSFER_REFUNDED'),
  );
  protected readonly blockedAccounts = computed(() =>
    this.events()
      .filter((e) => e.action === 'ACCOUNT_BLOCKED' && e.resourceId)
      .slice(0, 6),
  );
  protected readonly securityEvents = computed(() =>
    this.events()
      .filter((e) => e.outcome !== 'SUCCESS')
      .slice(0, 8),
  );
}
