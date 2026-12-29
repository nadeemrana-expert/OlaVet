import { Validators } from '@angular/forms';

/** The API's password policy (AuthRules in OlaVet.Application). */
export const passwordRules = [
  Validators.required,
  Validators.minLength(8),
  Validators.maxLength(72),
  Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).+$/),
];

export const PASSWORD_HINT =
  'At least 8 characters, with upper and lower case letters, a number and a symbol.';
