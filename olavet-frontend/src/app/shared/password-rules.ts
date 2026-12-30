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

/** The same rules one by one, to tick off while someone types. */
export const PASSWORD_PARTS: readonly { text: string; isIn: (password: string) => boolean }[] = [
  { text: '8 characters', isIn: (password) => password.length >= 8 },
  { text: 'upper case', isIn: (password) => /[A-Z]/.test(password) },
  { text: 'lower case', isIn: (password) => /[a-z]/.test(password) },
  { text: 'a number', isIn: (password) => /\d/.test(password) },
  { text: 'a symbol', isIn: (password) => /[\W_]/.test(password) },
];
