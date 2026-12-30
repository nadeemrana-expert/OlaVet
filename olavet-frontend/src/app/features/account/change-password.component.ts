import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { PasswordFieldComponent } from '../../shared/components/password-field/password-field.component';
import { passwordRules } from '../../shared/password-rules';
import {
  errorFocus,
  failureText,
  isWrong,
  newPasswordError,
  samePassword,
  showErrors,
} from '../auth/auth-form';

const isNew: ValidatorFn = (form) => {
  const password = form.get('newPassword')?.value;
  return password && password === form.get('currentPassword')?.value ? { unchanged: true } : null;
};

/** For every role. The API ends all sessions on a password change, so the user signs in again. */
@Component({
  selector: 'app-change-password',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, PasswordFieldComponent],
  template: `
    <div class="form-page narrow">
      <h1>Change password</h1>
      <form [formGroup]="form" (ngSubmit)="submit()">
        <!-- Tells a password manager whose password changes. -->
        <input type="email" autocomplete="username" [value]="email" hidden />
        <div class="form-group">
          <label for="currentPassword">Current password</label>
          <app-password-field
            inputId="currentPassword"
            name="current password"
            [control]="f.currentPassword"
            [error]="currentError()"
            (input)="refused.set(false)"
          />
        </div>
        <div class="form-group">
          <label for="newPassword">New password</label>
          <app-password-field
            #password
            inputId="newPassword"
            name="new password"
            [control]="f.newPassword"
            [error]="newError()"
            fresh
          />
        </div>
        <div class="form-group">
          <label for="confirmNewPassword">New password again</label>
          <input
            id="confirmNewPassword"
            [type]="password.shown() ? 'text' : 'password'"
            formControlName="confirmNewPassword"
            autocomplete="new-password"
            aria-describedby="confirmNewPassword-error"
            [class.invalid]="againError()"
            [attr.aria-invalid]="!!againError() || null"
          />
          @if (againError(); as error) {
            <span id="confirmNewPassword-error" class="error">{{ error }}</span>
          }
        </div>
        <p class="hint">This signs you out on every device. Then sign in with the new password.</p>
        @if (failure()) {
          <p class="error" role="alert">{{ failure() }}</p>
        }
        <div class="form-actions">
          <button type="submit" class="btn btn-primary" [disabled]="saving()">
            {{ saving() ? 'Changing…' : 'Change password' }}
          </button>
          <a routerLink="/dashboard" class="btn btn-cancel">Cancel</a>
        </div>
      </form>
    </div>
  `,
  styles: [
    `
      /* Edge's own eye: "Show" at the new password shows both. */
      input::-ms-reveal {
        display: none;
      }
      /* What was only passed through isn't called wrong (isWrong). */
      input.ng-pristine.ng-touched:not(:hover, :focus) {
        border-color: var(--line-field);
      }
      .hint + .error {
        margin-top: 1rem;
      }
    `,
  ],
})
export class ChangePasswordComponent {
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly focusError = errorFocus();

  protected readonly email = this.auth.currentUser()?.email ?? '';
  protected readonly saving = signal(false);
  /** The API doesn't know the current password as it was typed. */
  protected readonly refused = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      currentPassword: ['', Validators.required],
      newPassword: ['', passwordRules],
      confirmNewPassword: ['', Validators.required],
    },
    { validators: [samePassword('newPassword', 'confirmNewPassword'), isNew] },
  );
  protected readonly f = this.form.controls;

  protected currentError(): string | null {
    if (isWrong(this.f.currentPassword)) return 'Enter your current password';
    return this.refused() ? "This isn't your current password" : null;
  }
  protected newError(): string | null {
    const unchanged = this.f.newPassword.dirty && this.form.hasError('unchanged');
    return unchanged ? 'This is your current password' : newPasswordError(this.f.newPassword);
  }
  protected againError(): string | null {
    const again = this.f.confirmNewPassword;
    if (isWrong(again)) return 'Enter the new password again';
    return again.touched && this.form.hasError('mismatch') ? 'The two passwords differ' : null;
  }

  protected submit(): void {
    if (this.saving()) return;
    this.failure.set(null);
    if (this.form.invalid || this.refused()) {
      showErrors(this.form);
      this.focusError();
      return;
    }
    this.saving.set(true);
    this.auth.changePassword(this.form.getRawValue()).subscribe({
      next: () => this.notify.success('Password changed', 'Sign in with your new password.'),
      error: (error: unknown) => {
        this.saving.set(false);
        // 400 is the current password, unless the API lists fields: the form checks the rest as it does.
        if (error instanceof HttpErrorResponse && error.status === 400 && !error.error?.errors) {
          this.refused.set(true);
          this.focusError();
        } else {
          this.failure.set(failureText(error));
        }
      },
    });
  }
}
