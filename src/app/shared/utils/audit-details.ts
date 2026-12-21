/** Audit details are a JSON string of facts; turn them into rows, or keep the raw text. */
export function parseAuditDetails(details: string | null): { key: string; value: string }[] {
  if (!details) return [];
  try {
    const parsed: unknown = JSON.parse(details);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return Object.entries(parsed).map(([key, value]) => ({
        key,
        value: typeof value === 'string' ? value : JSON.stringify(value),
      }));
    }
  } catch {
    // not JSON
  }
  return [{ key: 'details', value: details }];
}
