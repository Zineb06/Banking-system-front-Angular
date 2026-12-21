import { Pipe, PipeTransform } from '@angular/core';

/**
 * 12-digit account numbers, grouped or masked.
 * `{{ n | accountNumber }}` → 4829 0173 5624, `{{ n | accountNumber: 'masked' }}` → •••• 5624
 */
@Pipe({ name: 'accountNumber' })
export class AccountNumberPipe implements PipeTransform {
  transform(value: string | null | undefined, mode: 'grouped' | 'masked' = 'grouped'): string {
    if (!value) return '—';
    if (mode === 'masked') return `•••• ${value.slice(-4)}`;
    return value.replace(/(\d{4})(?=\d)/g, '$1 ');
  }
}
