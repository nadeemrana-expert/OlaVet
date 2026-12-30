import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { PasswordFieldComponent } from '../../../shared/components/password-field/password-field.component';
import { passwordRules } from '../../../shared/password-rules';
import {
  emailError,
  errorFocus,
  failureText,
  isWrong,
  newPasswordError,
  samePassword,
  showErrors,
} from '../auth-form';
import { AuthLayoutComponent } from '../auth-layout/auth-layout.component';
import { WakingUpComponent } from '../waking-up.component';

// As the API has them (AuthRules in OlaVet.Application): letters of any script, and one at least that isn't a space.
const nameRules = [
  Validators.required,
  Validators.maxLength(100),
  Validators.pattern(/^(?=.*\S)[\p{L}\p{M}\s'.-]+$/u),
];
const PHONE = /^\+?[\d\s()-]{7,20}$/;

/** For pet owners. Whoever works at the clinic gets an account from an admin. */
@Component({
  selector: 'app-register',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    AuthLayoutComponent,
    PasswordFieldComponent,
    WakingUpComponent,
  ],
  templateUrl: './register.component.html',
  styleUrl: '../auth-form.scss',
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);
  private readonly returnUrl =
    inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl') || '/dashboard';
  private readonly focusError = errorFocus();

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      firstName: ['', nameRules],
      lastName: ['', nameRules],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(256)]],
      phoneNumber: ['', Validators.pattern(PHONE)],
      password: ['', passwordRules],
      confirmPassword: ['', Validators.required],
      gdprConsent: [false, Validators.requiredTrue],
    },
    { validators: samePassword('password', 'confirmPassword') },
  );
  protected readonly f = this.form.controls;
  protected readonly submitting = signal(false);
  /** The email has an account already. */
  protected readonly taken = signal(false);
  protected readonly failure = signal<string | null>(null);

  /** For aria-invalid too, which is left out rather than "false". */
  protected isWrong(field: AbstractControl): true | null {
    return isWrong(field) || null;
  }
  protected nameError(name: AbstractControl, which: 'first' | 'last'): string {
    if (name.hasError('maxlength')) return 'Use 100 letters at most';
    return name.value.trim() ? 'Use letters only' : `Enter your ${which} name`;
  }
  protected emailError(): string | null {
    return emailError(this.f.email);
  }
  protected passwordError(): string | null {
    return newPasswordError(this.f.password);
  }
  protected againError(): string | null {
    const again = this.f.confirmPassword;
    if (isWrong(again)) return 'Enter the password again';
    return again.touched && this.form.hasError('mismatch') ? 'The two passwords differ' : null;
  }

  protected onSubmit(): void {
    if (this.submitting()) return;
    this.failure.set(null);
    if (this.form.invalid || this.taken()) {
      showErrors(this.form);
      this.focusError();
      return;
    }

    this.submitting.set(true);
    this.auth.register(this.form.getRawValue()).subscribe({
      next: () => {
        this.notify.success('Account created', 'Add your pet, then book its first visit.');
        this.router.navigateByUrl(this.returnUrl);
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        if (error instanceof HttpErrorResponse && error.status === 409) {
          this.taken.set(true);
          this.focusError();
        } else {
          this.failure.set(failureText(error));
        }
      },
    });
  }
}
