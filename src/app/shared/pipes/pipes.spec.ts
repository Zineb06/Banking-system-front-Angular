import { AccountNumberPipe } from './account-number.pipe';
import { EnumLabelPipe, enumLabel } from './enum-label.pipe';
import { MoneyPipe } from './money.pipe';
import { ShortIdPipe } from './short-id.pipe';

describe('AccountNumberPipe', () => {
  const pipe = new AccountNumberPipe();

  it('groups a 12-digit number in blocks of four', () => {
    expect(pipe.transform('482901735624')).toBe('4829 0173 5624');
  });

  it('masks all but the last four digits', () => {
    expect(pipe.transform('482901735624', 'masked')).toBe('•••• 5624');
  });

  it('shows a dash for empty values', () => {
    expect(pipe.transform(null)).toBe('—');
    expect(pipe.transform(undefined)).toBe('—');
    expect(pipe.transform('')).toBe('—');
  });
});

describe('enumLabel / EnumLabelPipe', () => {
  it('turns a backend enum into a sentence-case label', () => {
    expect(enumLabel('PENDING_VERIFICATION')).toBe('Pending verification');
    expect(enumLabel('ACTIVE')).toBe('Active');
  });

  it('returns an empty string for missing values', () => {
    expect(enumLabel(null)).toBe('');
    expect(new EnumLabelPipe().transform(undefined)).toBe('');
  });
});

describe('MoneyPipe', () => {
  const pipe = new MoneyPipe();

  it('formats euros with two decimals', () => {
    expect(pipe.transform(1250)).toBe('€1,250.00');
    expect(pipe.transform(42.5)).toBe('€42.50');
  });

  it('can always show the sign', () => {
    expect(pipe.transform(100, 'EUR', 'always')).toBe('+€100.00');
    expect(pipe.transform(-100, 'EUR', 'always')).toBe('-€100.00');
  });

  it('shows a dash for missing or invalid amounts', () => {
    expect(pipe.transform(null)).toBe('—');
    expect(pipe.transform(undefined)).toBe('—');
    expect(pipe.transform(Number.NaN)).toBe('—');
  });

  it('still formats zero', () => {
    expect(pipe.transform(0)).toBe('€0.00');
  });
});

describe('ShortIdPipe', () => {
  const pipe = new ShortIdPipe();
  const id = '7f1d2c3b-4a5e-4f60-9b7c-a11ce0000001';

  it('keeps the first eight characters of a long id', () => {
    expect(pipe.transform(id)).toBe('7f1d2c3b…');
  });

  it('accepts a custom length', () => {
    expect(pipe.transform(id, 4)).toBe('7f1d…');
  });

  it('leaves short values untouched', () => {
    expect(pipe.transform('abc')).toBe('abc');
  });

  it('shows a dash for empty values', () => {
    expect(pipe.transform(null)).toBe('—');
  });
});
