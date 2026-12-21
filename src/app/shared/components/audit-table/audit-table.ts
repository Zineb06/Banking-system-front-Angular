import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AuditEvent } from '@core/models/banking.models';
import { EnumLabelPipe } from '@shared/pipes/enum-label.pipe';
import { ShortIdPipe } from '@shared/pipes/short-id.pipe';
import { StatusBadge } from '../status-badge/status-badge';

/** Audit events as a table. Selecting a row emits the event (to show its details). */
@Component({
  selector: 'app-audit-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, EnumLabelPipe, ShortIdPipe, StatusBadge],
  styles: `
    .service {
      color: var(--color-text-muted);
      font-size: 0.76rem;
    }
    .actor-system {
      color: var(--color-info);
    }
    @media (max-width: 760px) {
      .hide-sm {
        display: none;
      }
    }
  `,
  template: `
    <div class="table-wrapper">
      <table class="table">
        <thead>
          <tr>
            <th>When</th>
            <th>Action</th>
            <th class="hide-sm">Actor</th>
            @if (!compact()) {
              <th class="hide-sm">Resource</th>
            }
            <th>Outcome</th>
          </tr>
        </thead>
        <tbody>
          @for (event of events(); track event.eventId) {
            <tr
              class="row-link"
              tabindex="0"
              (click)="selected.emit(event)"
              (keydown.enter)="selected.emit(event)"
            >
              <td class="muted text-sm">
                {{ event.occurredAt | date: 'MMM d' }}<br />{{
                  event.occurredAt | date: 'HH:mm:ss'
                }}
              </td>
              <td>
                <p class="strong text-sm">{{ event.action | enumLabel }}</p>
                <p class="service">{{ event.service }}</p>
              </td>
              <td class="hide-sm mono text-sm" [class.actor-system]="!isUserId(event.actor)">
                {{ isUserId(event.actor) ? (event.actor | shortId) : event.actor }}
              </td>
              @if (!compact()) {
                <td class="hide-sm text-sm">
                  @if (event.resourceId) {
                    <span class="muted">{{ event.resourceType | enumLabel }}</span>
                    <span class="mono"> {{ event.resourceId | shortId: 12 }}</span>
                  } @else {
                    <span class="subtle">—</span>
                  }
                </td>
              }
              <td><app-status-badge [status]="event.outcome" /></td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class AuditTable {
  readonly events = input.required<AuditEvent[]>();
  readonly compact = input(false);
  readonly selected = output<AuditEvent>();

  /** Keycloak ids are UUIDs; other actors are "system:…", "razorpay", "anonymous", "unknown". */
  protected isUserId(actor: string): boolean {
    return /^[0-9a-f-]{32,36}$/i.test(actor);
  }
}
