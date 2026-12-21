import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  numberAttribute,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuditApi } from '@core/api/audit.api';
import { toApiError } from '@core/http/api-error';
import {
  AUDIT_OUTCOMES,
  AuditEvent,
  AuditOutcome,
  AuditSearchQuery,
  KNOWN_AUDIT_ACTIONS,
} from '@core/models/banking.models';
import { Alert } from '@shared/components/alert/alert';
import { AuditEventDialog } from '@shared/components/audit-event-dialog/audit-event-dialog';
import { AuditTable } from '@shared/components/audit-table/audit-table';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { Icon } from '@shared/components/icon/icon';
import { PageHeader } from '@shared/components/page-header/page-header';
import { Pagination } from '@shared/components/pagination/pagination';
import { Panel } from '@shared/components/panel/panel';
import { Spinner } from '@shared/components/spinner/spinner';
import { EnumLabelPipe } from '@shared/pipes/enum-label.pipe';

const PAGE_SIZES = [25, 50, 100, 200];

/**
 * GET /api/v1/audit/events (admin). Filters live in the URL, so a filtered view
 * can be linked to (e.g. /admin/audit?outcome=DENIED).
 */
@Component({
  selector: 'app-audit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    Alert,
    AuditEventDialog,
    AuditTable,
    EmptyState,
    Icon,
    PageHeader,
    Pagination,
    Panel,
    Spinner,
    EnumLabelPipe,
  ],
  templateUrl: './audit.html',
  styles: `
    .filters {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr)) auto;
      gap: var(--space-3);
      align-items: end;
      padding: 0 var(--space-6) var(--space-4);
    }
    label {
      display: grid;
      gap: 4px;
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--color-text-muted);
    }
    .buttons {
      display: flex;
      gap: var(--space-2);
    }
    @media (max-width: 1000px) {
      .filters {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .buttons {
        grid-column: 1 / -1;
      }
    }
    @media (max-width: 560px) {
      .filters {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class Audit {
  // query params, bound by the router
  readonly actor = input<string>();
  readonly action = input<string>();
  readonly resourceId = input<string>();
  readonly outcome = input<AuditOutcome | ''>();
  readonly page = input(0, { transform: (v: unknown) => numberAttribute(v, 0) });
  readonly size = input(50, { transform: (v: unknown) => numberAttribute(v, 50) });

  private readonly api = inject(AuditApi);
  private readonly router = inject(Router);

  protected readonly outcomes = AUDIT_OUTCOMES;
  protected readonly actions = KNOWN_AUDIT_ACTIONS;
  protected readonly pageSizes = PAGE_SIZES;
  protected readonly selected = signal<AuditEvent | null>(null);

  protected readonly filters = inject(FormBuilder).nonNullable.group({
    actor: '',
    action: '',
    resourceId: '',
    outcome: '' as AuditOutcome | '',
    size: 50,
  });

  private readonly query = computed<AuditSearchQuery>(() => ({
    actor: this.actor(),
    action: this.action(),
    resourceId: this.resourceId(),
    outcome: this.outcome(),
    page: this.page(),
    size: this.size(),
  }));

  protected readonly events = rxResource({
    params: () => this.query(),
    stream: ({ params }) => this.api.search(params),
  });
  protected readonly rows = computed(() => (this.events.hasValue() ? this.events.value() : []));
  protected readonly error = computed(() => {
    const error = this.events.error();
    return error ? toApiError(error) : null;
  });
  protected readonly hasNext = computed(() => this.rows().length === this.size());
  protected readonly activeFilterCount = computed(
    () => [this.actor(), this.action(), this.resourceId(), this.outcome()].filter(Boolean).length,
  );

  constructor() {
    // the form shows what the URL says
    effect(() => {
      const query = this.query();
      this.filters.setValue({
        actor: query.actor ?? '',
        action: query.action ?? '',
        resourceId: query.resourceId ?? '',
        outcome: query.outcome ?? '',
        size: query.size ?? 50,
      });
    });
  }

  protected search(): void {
    const { size, ...filters } = this.filters.getRawValue();
    this.navigate({ ...filters, size, page: 0 });
  }

  protected clear(): void {
    this.navigate({ size: this.size(), page: 0 });
  }

  protected goToPage(page: number): void {
    this.navigate({ ...this.query(), page });
  }

  private navigate(query: AuditSearchQuery): void {
    // empty values and defaults stay out of the URL
    const queryParams = Object.fromEntries(
      Object.entries(query).map(([key, value]) => [
        key,
        value === '' || (key === 'page' && value === 0) ? null : value,
      ]),
    );
    void this.router.navigate([], { queryParams });
  }
}
