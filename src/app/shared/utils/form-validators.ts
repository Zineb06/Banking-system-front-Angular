import { AbstractControl, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';

/** account-service generates 12-digit numbers. */
export const accountNumberValidator: ValidatorFn = Validators.pattern(/^\d{12}$/);

export const otpValidator: ValidatorFn = Validators.pattern(/^\d{6}$/);

export const phoneValidator: ValidatorFn = Validators.pattern(/^\+?[\d\s().-]{7,20}$/);

/** At most two decimals, like the backend's precision 15, scale 2. */
export const moneyValidator: ValidatorFn = (control) => {
  const value = control.value;
  if (value === null || value === '' || value === undefined) return null;
  return /^\d+(\.\d{1,2})?$/.test(String(value)) ? null : { money: true };
};

/** The control must differ from a sibling control (e.g. receiver ≠ sender). */
export function differentFrom(siblingName: string, errorKey = 'sameAs'): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const sibling = control.parent?.get(siblingName);
    return sibling && control.value && control.value === sibling.value
      ? { [errorKey]: true }
      : null;
  };
}

/** The control must not exceed a dynamic maximum (e.g. the selected account's balance). */
export function maxFrom(getMax: () => number | null, errorKey = 'exceedsBalance'): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const max = getMax();
    const value = Number(control.value);
    return max !== null && !Number.isNaN(value) && value > max ? { [errorKey]: { max } } : null;
  };
}
