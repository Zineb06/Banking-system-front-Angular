import { FormControl, FormGroup } from '@angular/forms';
import {
  accountNumberValidator,
  differentFrom,
  maxFrom,
  moneyValidator,
  otpValidator,
  phoneValidator,
} from './form-validators';
import { statusTone } from './status-tone';
import { firstErrorMessage } from './validation-messages';

const control = (value: unknown) => new FormControl(value);

describe('form validators', () => {
  describe('accountNumberValidator', () => {
    it('accepts exactly 12 digits', () => {
      expect(accountNumberValidator(control('482901735624'))).toBeNull();
    });

    it.each(['48290173562', '4829017356245', '48290173562a', '4829 0173 5624'])(
      'rejects %s',
      (value) => {
        expect(accountNumberValidator(control(value))).not.toBeNull();
      },
    );
  });

  describe('otpValidator', () => {
    it('accepts a 6-digit code', () => {
      expect(otpValidator(control('123456'))).toBeNull();
    });

    it('rejects codes of the wrong length or with letters', () => {
      expect(otpValidator(control('12345'))).not.toBeNull();
      expect(otpValidator(control('12345a'))).not.toBeNull();
    });
  });

  describe('phoneValidator', () => {
    it('accepts international and formatted numbers', () => {
      expect(phoneValidator(control('+33 6 12 34 56 78'))).toBeNull();
      expect(phoneValidator(control('(555) 123-4567'))).toBeNull();
    });

    it('rejects text and too short numbers', () => {
      expect(phoneValidator(control('call me'))).not.toBeNull();
      expect(phoneValidator(control('123'))).not.toBeNull();
    });
  });

  describe('moneyValidator', () => {
    it.each([null, '', undefined])('ignores empty value %s', (value) => {
      expect(moneyValidator(control(value))).toBeNull();
    });

    it.each(['10', '10.5', '10.55', 99.99])('accepts %s', (value) => {
      expect(moneyValidator(control(value))).toBeNull();
    });

    it.each(['10.555', '-5', 'abc', '1e3'])('rejects %s', (value) => {
      expect(moneyValidator(control(value))).toEqual({ money: true });
    });
  });

  describe('differentFrom', () => {
    const form = () =>
      new FormGroup({
        sender: new FormControl('482901735624'),
        receiver: new FormControl('', differentFrom('sender')),
      });

    it('flags a receiver equal to the sender', () => {
      const group = form();
      group.controls.receiver.setValue('482901735624');
      expect(group.controls.receiver.errors).toEqual({ sameAs: true });
    });

    it('accepts a different receiver', () => {
      const group = form();
      group.controls.receiver.setValue('218745920145');
      expect(group.controls.receiver.errors).toBeNull();
    });

    it('does nothing outside a form group', () => {
      expect(differentFrom('sender')(control('x'))).toBeNull();
    });
  });

  describe('maxFrom', () => {
    it('flags an amount above the dynamic maximum', () => {
      expect(maxFrom(() => 100)(control(150))).toEqual({ exceedsBalance: { max: 100 } });
    });

    it('accepts an amount equal to the maximum', () => {
      expect(maxFrom(() => 100)(control(100))).toBeNull();
    });

    it('is disabled while no maximum is known', () => {
      expect(maxFrom(() => null)(control(1_000_000))).toBeNull();
    });

    it('supports a custom error key', () => {
      expect(maxFrom(() => 5, 'tooMuch')(control(6))).toEqual({ tooMuch: { max: 5 } });
    });
  });
});

describe('firstErrorMessage', () => {
  it('returns null without errors', () => {
    expect(firstErrorMessage(null)).toBeNull();
  });

  it('uses the shared wording', () => {
    expect(firstErrorMessage({ required: true })).toBe('This field is required.');
    expect(firstErrorMessage({ min: { min: 1, actual: 0 } })).toBe('Must be at least 1.');
    expect(firstErrorMessage({ minlength: { requiredLength: 3, actualLength: 1 } })).toBe(
      'Must be at least 3 characters.',
    );
  });

  it('prefers a field-specific override', () => {
    expect(firstErrorMessage({ pattern: true }, { pattern: 'Enter 12 digits.' })).toBe(
      'Enter 12 digits.',
    );
  });

  it('falls back to a generic message for unknown errors', () => {
    expect(firstErrorMessage({ somethingElse: true })).toBe('The value is not valid.');
  });
});

describe('statusTone', () => {
  it.each([
    ['ACTIVE', 'success'],
    ['BLOCKED', 'danger'],
    ['PENDING_VERIFICATION', 'warning'],
    ['PROCESSING', 'info'],
    ['REFUNDED', 'neutral'],
    ['DENIED', 'danger'],
  ])('maps %s to %s', (status, tone) => {
    expect(statusTone(status)).toBe(tone);
  });

  it('falls back to neutral for unknown statuses', () => {
    expect(statusTone('SOMETHING_NEW')).toBe('neutral');
  });
});
