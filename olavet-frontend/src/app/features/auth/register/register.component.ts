import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { PASSWORD_HINT, passwordRules } from '../../../shared/password-rules';
import { NotificationService } from '../../../core/services/notification.service';

/**
 * A form-level error when the two passwords differ. It stays on the group: setting it on confirmPassword
 * with setErrors() would wipe that control's own errors (such as required) and outlive the next keystroke.
 */
function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const pass = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return confirm && pass !== confirm ? { mismatch: true } : null;
}
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { AuthLayoutComponent } from '../auth-layout/auth-layout.component';

@Component({
  selector: 'app-register',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, AuthLayoutComponent, IconComponent],
  templateUrl: './register.component.html',
  styleUrl: '../auth-form.scss',
})
export class RegisterComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);

  protected readonly form = this.fb.group(
    {
      firstName: ['', [Validators.required, Validators.minLength(2)]],
      lastName: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      phoneNumber: [''],
      password: ['', passwordRules],
      confirmPassword: ['', [Validators.required]],
      gdprConsent: [false, [Validators.requiredTrue]],
    },
    { validators: passwordsMatch },
  );
  protected readonly f = this.form.controls;
  protected readonly passwordHint = PASSWORD_HINT;
  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);

  protected togglePassword(): void {
    this.showPassword.update((shown) => !shown);
  }

  protected onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.auth.register(this.form.getRawValue()).subscribe({
      next: () => {
        this.notify.success('Account created!', 'Welcome to OlaVet.');
        this.router.navigate(['/dashboard']);
      },
      error: () => this.submitting.set(false),
    });
  }
}
