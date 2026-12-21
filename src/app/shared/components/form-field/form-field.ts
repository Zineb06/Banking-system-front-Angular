import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl } from '@angular/forms';
import { firstErrorMessage } from '@shared/utils/validation-messages';

let nextId = 0;

/**
 * Label, hint and validation message around a projected control:
 * <app-form-field label="Amount" for="amount" [control]="form.controls.amount">
 *   <input id="amount" class="input" formControlName="amount" />
 * </app-form-field>
 * The error shows once the control is touched (or the form was submitted and marked touched).
 */
@Component({
  selector: 'app-form-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: grid;
      gap: 6px;
    }
    label {
      font-size: 0.84rem;
      font-weight: 600;
    }
    .optional {
      color: var(--color-text-subtle);
      font-weight: 400;
    }
    .hint {
      color: var(--color-text-muted);
      font-size: 0.78rem;
    }
    .error {
      color: var(--color-danger);
      font-size: 0.78rem;
    }
  `,
  template: `
    <label [attr.for]="forId()">
      {{ label() }}
      @if (optional()) {
        <span class="optional">(optional)</span>
      }
    </label>
    <ng-content />
    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    } @else if (hint()) {
      <p class="hint">{{ hint() }}</p>
    }
  `,
})
export class FormField implements OnInit {
  readonly label = input.required<string>();
  readonly control = input<AbstractControl | null>(null);
  readonly hint = input('');
  readonly optional = input(false);
  /** Per-field wording, by validator key: { pattern: 'Enter the 12-digit account number.' } */
  readonly messages = input<Record<string, string>>({});
  /** id of the projected control, for the label. Defaults to a generated one. */
  readonly for = input<string>('');

  private readonly destroyRef = inject(DestroyRef);
  private readonly generatedId = `field-${++nextId}`;
  /** Bumped on every status/value/touch change so error() recomputes. */
  private readonly version = signal(0);

  protected readonly forId = computed(() => this.for() || this.generatedId);
  protected readonly error = computed(() => {
    this.version();
    const control = this.control();
    if (!control || !control.touched || control.valid) return null;
    return firstErrorMessage(control.errors, this.messages());
  });

  ngOnInit(): void {
    const control = this.control();
    if (!control) return;
    control.events
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.version.update((v) => v + 1));
  }
}
