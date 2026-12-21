import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Icon } from '@shared/components/icon/icon';

const ACCOUNT_NUMBER = /^\d{12}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Opens an account (12 digits) or a transfer (UUID) by its identifier.
 * There is no "list all accounts" endpoint, so admins look things up by id.
 */
@Component({
  selector: 'app-lookup-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Icon],
  styles: `
    form {
      display: flex;
      gap: var(--space-2);
    }
    .field {
      position: relative;
      flex: 1;
    }
    .field app-icon {
      position: absolute;
      left: 12px;
      top: 50%;
      transform: translateY(-50%);
      color: var(--color-text-subtle);
    }
    .field .input {
      padding-left: 38px;
    }
    .error {
      margin-top: 6px;
      color: var(--color-danger);
      font-size: 0.8rem;
    }
  `,
  template: `
    <form (ngSubmit)="open()">
      <label class="field">
        <span class="sr-only">Account number or transaction id</span>
        <app-icon name="search" [size]="16" />
        <input
          class="input mono"
          name="lookup"
          [ngModel]="value()"
          (ngModelChange)="value.set($event); error.set(null)"
          placeholder="12-digit account number or transaction id"
          autocomplete="off"
        />
      </label>
      <button type="submit" class="btn btn-primary">Open</button>
    </form>
    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    }
  `,
})
export class LookupForm {
  private readonly router = inject(Router);
  protected readonly value = signal('');
  protected readonly error = signal<string | null>(null);

  protected open(): void {
    const value = this.value().replace(/\s/g, '');
    if (ACCOUNT_NUMBER.test(value)) {
      void this.router.navigate(['/accounts', value]);
    } else if (UUID.test(value)) {
      void this.router.navigate(['/transactions', value]);
    } else {
      this.error.set('Enter a 12-digit account number or a transaction id (UUID).');
    }
  }
}
