import { ElementRef, Injector, afterNextRender, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormControl, ValidatorFn } from '@angular/forms';
import { PASSWORD_PARTS } from '../../shared/password-rules';

// What the forms about an account share: signing in, creating one, changing its password.

/** Why it didn't work, when no field is to blame. */
export function failureText(error: unknown): string {
  switch (error instanceof HttpErrorResponse ? error.status : undefined) {
    case 0:
      return "OlaVet can't be reached. Check your internet connection, then try again.";
    case 400:
      return "OlaVet can't accept this. Check what you entered, then try again.";
    case 429:
      return 'Too many tries. Wait a few minutes, then try again.';
    case 502:
    case 503:
    case 504:
      return 'OlaVet is still waking up. Try again in a minute.';
    default:
      return 'Something went wrong on our side. Try again in a minute.';
  }
}

/**
 * Whether to say that a field is wrong: once something was typed and the field left, or the form sent (`showErrors`).
 * One that was only passed through stays quiet. The first field has the focus from the start, and an error appearing
 * as someone presses "Create an account" would move that link away from under the mouse.
 */
export const isWrong = ({ dirty, touched, invalid }: AbstractControl): boolean =>
  dirty && touched && invalid;

/** The form was sent as it is: now every field says what is wrong with it. */
export function showErrors(form: AbstractControl): void {
  form.markAllAsDirty();
  form.markAllAsTouched();
}

/** Says what is wrong with an email address. */
export function emailError(email: FormControl<string>): string | null {
  if (!isWrong(email)) return null;
  return email.hasError('required') ? 'Enter your email' : 'Enter an email like name@example.com';
}

/** Says what is wrong with a new password. */
export function newPasswordError(password: FormControl<string>): string | null {
  if (!isWrong(password)) return null;
  if (!password.value) return 'Choose a password';
  if (password.hasError('maxlength')) return 'Use 72 characters at most';
  const missing = PASSWORD_PARTS.filter((part) => !part.isIn(password.value));
  return `Still missing: ${missing.map((part) => part.text).join(', ')}`;
}

/**
 * A form-level error (`mismatch`) when the password typed again differs. It stays on the group: setting it on the
 * control with setErrors() would wipe that control's own errors (such as required) and outlive the next keystroke.
 */
export const samePassword =
  (password: string, again: string): ValidatorFn =>
  (form) => {
    const typedAgain = form.get(again)?.value;
    return typedAgain && typedAgain !== form.get(password)?.value ? { mismatch: true } : null;
  };

/** Returns a function that takes the reader to the first field with an error, once the page shows it. */
export function errorFocus(): () => void {
  const host: HTMLElement = inject(ElementRef).nativeElement;
  const injector = inject(Injector);
  return () =>
    afterNextRender(() => host.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), {
      injector,
    });
}
