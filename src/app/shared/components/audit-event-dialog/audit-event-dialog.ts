import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuditEvent } from '@core/models/banking.models';
import { EnumLabelPipe } from '@shared/pipes/enum-label.pipe';
import { parseAuditDetails } from '@shared/utils/audit-details';
import { CopyButton } from '../copy-button/copy-button';
import { Modal } from '../modal/modal';
import { StatusBadge } from '../status-badge/status-badge';

/** Every field of one audit event, with links to the account or transfer it concerns. */
@Component({
  selector: 'app-audit-event-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, EnumLabelPipe, CopyButton, Modal, StatusBadge],
  styles: `
    h3 {
      margin: var(--space-5) 0 var(--space-3);
      font-size: 0.9rem;
    }
    .facts {
      margin: 0;
      padding: var(--space-3) var(--space-4);
      border-radius: var(--radius-md);
      background: var(--color-surface-muted);
    }
  `,
  template: `
    @let e = event();
    <app-modal
      [title]="e.action | enumLabel"
      [subtitle]="e.service"
      [width]="600"
      (closed)="closed.emit()"
    >
      <dl class="details-list">
        <dt>Outcome</dt>
        <dd><app-status-badge [status]="e.outcome" /></dd>
        <dt>Occurred</dt>
        <dd>{{ e.occurredAt | date: 'MMM d, y, HH:mm:ss.SSS' }}</dd>
        <dt>Received</dt>
        <dd>{{ e.receivedAt | date: 'MMM d, y, HH:mm:ss.SSS' }}</dd>
        <dt>Actor</dt>
        <dd class="mono text-sm">
          {{ e.actor }} <app-copy-button [value]="e.actor" label="actor" />
          <a
            class="text-xs"
            style="margin-left: 6px"
            [routerLink]="['/admin/audit']"
            [queryParams]="{ actor: e.actor }"
            (click)="closed.emit()"
            >All events by this actor</a
          >
        </dd>
        <dt>Resource</dt>
        <dd>
          @if (e.resourceId) {
            {{ e.resourceType | enumLabel }}
            @if (resourceLink(); as link) {
              <a class="mono text-sm" [routerLink]="link" (click)="closed.emit()">{{
                e.resourceId
              }}</a>
            } @else {
              <span class="mono text-sm">{{ e.resourceId }}</span>
            }
          } @else {
            —
          }
        </dd>
        <dt>IP address</dt>
        <dd class="mono text-sm">{{ e.ip || '—' }}</dd>
        <dt>Event id</dt>
        <dd class="mono text-sm">
          {{ e.eventId }} <app-copy-button [value]="e.eventId" label="event id" />
        </dd>
      </dl>

      @if (details().length) {
        <h3>Details</h3>
        <dl class="details-list facts">
          @for (fact of details(); track fact.key) {
            <dt>{{ fact.key }}</dt>
            <dd class="text-sm">{{ fact.value }}</dd>
          }
        </dl>
      }
    </app-modal>
  `,
})
export class AuditEventDialog {
  readonly event = input.required<AuditEvent>();
  readonly closed = output<void>();

  protected readonly details = computed(() => parseAuditDetails(this.event().details));
  protected readonly resourceLink = computed(() => {
    const { resourceType, resourceId } = this.event();
    if (!resourceId) return null;
    if (resourceType === 'ACCOUNT') return ['/accounts', resourceId];
    if (resourceType === 'TRANSACTION') return ['/transactions', resourceId];
    return null;
  });
}
