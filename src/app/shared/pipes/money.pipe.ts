import { Pipe, PipeTransform } from '@angular/core';

const formatters = new Map<string, Intl.NumberFormat>();

/** Amounts in the bank's currency (the backend works in EUR). `{{ 1250 | money }}` → €1,250.00 */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(
    value: number | null | undefined,
    currency = 'EUR',
    signDisplay: 'auto' | 'always' = 'auto',
  ): string {
    if (value === null || value === undefined || Number.isNaN(value)) return '—';
    return formatter(currency, signDisplay).format(value);
  }
}

function formatter(currency: string, signDisplay: 'auto' | 'always'): Intl.NumberFormat {
  const key = `${currency}:${signDisplay}`;
  let format = formatters.get(key);
  if (!format) {
    format = new Intl.NumberFormat('en-IE', { style: 'currency', currency, signDisplay });
    formatters.set(key, format);
  }
  return format;
}
