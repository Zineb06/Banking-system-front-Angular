import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Icon } from '../icon/icon';

/**
 * Previous / next paging for APIs that return a page without a total count
 * (like GET /audit/events): there is a next page when the page came back full.
 */
@Component({
  selector: 'app-pagination',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  styles: `
    :host {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-3);
      flex-wrap: wrap;
    }
  `,
  template: `
    <span class="muted text-sm">Page {{ page() + 1 }} · {{ itemCount() }} shown</span>
    <div class="row">
      <button
        type="button"
        class="btn btn-secondary btn-sm"
        [disabled]="page() === 0 || disabled()"
        (click)="pageChange.emit(page() - 1)"
      >
        <app-icon name="chevron-left" [size]="16" /> Previous
      </button>
      <button
        type="button"
        class="btn btn-secondary btn-sm"
        [disabled]="!hasNext() || disabled()"
        (click)="pageChange.emit(page() + 1)"
      >
        Next <app-icon name="chevron-right" [size]="16" />
      </button>
    </div>
  `,
})
export class Pagination {
  /** 0-based, like Spring's PageRequest. */
  readonly page = input.required<number>();
  readonly hasNext = input.required<boolean>();
  readonly itemCount = input(0);
  readonly disabled = input(false);
  readonly pageChange = output<number>();
}
