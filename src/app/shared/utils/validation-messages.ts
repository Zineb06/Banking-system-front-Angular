import { ValidationErrors } from '@angular/forms';

type MessageFactory = (error: unknown) => string;

/** One wording for every validation error in the app. Forms can override per field. */
const MESSAGES: Record<string, MessageFactory> = {
  required: () => 'This field is required.',
  email: () => 'Enter a valid email address.',
  min: (e) => `Must be at least ${(e as { min: number }).min}.`,
  max: (e) => `Must be at most ${(e as { max: number }).max}.`,
  minlength: (e) =>
    `Must be at least ${(e as { requiredLength: number }).requiredLength} characters.`,
  maxlength: (e) =>
    `Must be at most ${(e as { requiredLength: number }).requiredLength} characters.`,
  pattern: () => 'The format is not valid.',
  money: () => 'Use at most two decimals.',
  sameAs: () => 'Must be different from the sending account.',
  exceedsBalance: () => 'The amount is higher than the available balance.',
};

export function firstErrorMessage(
  errors: ValidationErrors | null,
  overrides: Record<string, string> = {},
): string | null {
  if (!errors) return null;
  const [key, value] = Object.entries(errors)[0];
  return overrides[key] ?? MESSAGES[key]?.(value) ?? 'The value is not valid.';
}
