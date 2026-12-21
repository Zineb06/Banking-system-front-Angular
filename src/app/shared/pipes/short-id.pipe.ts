import { Pipe, PipeTransform } from '@angular/core';

/** UUIDs are long; show their first block. The full id stays available to copy. */
@Pipe({ name: 'shortId' })
export class ShortIdPipe implements PipeTransform {
  transform(value: string | null | undefined, length = 8): string {
    if (!value) return '—';
    return value.length > length ? `${value.slice(0, length)}…` : value;
  }
}
