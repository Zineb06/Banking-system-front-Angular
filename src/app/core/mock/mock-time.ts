/** Java LocalDateTime as Jackson writes it: local time, no zone ("2026-12-20T10:15:00.123"). */
export function localDateTime(date: Date = new Date()): string {
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return shifted.toISOString().slice(0, -1);
}

/** Java Instant as Jackson writes it: UTC with a Z. */
export function instant(date: Date = new Date()): string {
  return date.toISOString();
}

export function minutesAgo(minutes: number): Date {
  return new Date(Date.now() - minutes * 60_000);
}

export function randomDigits(length: number): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(length)), (byte) => byte % 10).join('');
}

export function uuid(): string {
  return crypto.randomUUID();
}
