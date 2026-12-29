import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { PASSWORD_HINT, passwordRules } from '../../shared/password-rules';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const confirm = group.get('confirmNewPassword')?.value;
  return confirm && group.get('newPassword')?.value !== confirm ? { mismatch: true } : null;
}

/** For every role. The API ends all sessions on a password change, so the user signs in again. */
@Component({
  selector: 'app-change-password',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="form-page">
      <h1>Change Password</h1>
      <form [formGroup]="form" (ngSubmit)="submit()" class="form-card">
        <div class="form-group">
          <label for="currentPassword">Current password</label>
          <input
            id="currentPassword"
            type="password"
            formControlName="currentPassword"
            autocomplete="current-password"
          />
          @if (f.currentPassword.touched && f.currentPassword.invalid) {
            <span class="error">Enter your current password</span>
          }
        </div>
        <div class="form-group">
          <label for="newPassword">New password</label>
          <input
            id="newPassword"
            type="password"
            formControlName="newPassword"
            autocomplete="new-password"
            aria-describedby="new-password-hint"
          />
          <span
            id="new-password-hint"
            [class]="f.newPassword.touched && f.newPassword.invalid ? 'error' : 'hint'"
          >
            {{ passwordHint }}
          </span>
        </div>
        <div class="form-group">
          <label for="confirmNewPassword">New password again</label>
          <input
            id="confirmNewPassword"
            type="password"
            formControlName="confirmNewPassword"
            autocomplete="new-password"
          />
          @if (f.confirmNewPassword.touched && form.hasError('mismatch')) {
            <span class="error">The two passwords differ</span>
          }
        </div>
        <p class="hint">You will be signed out everywhere and sign in with the new password.</p>
        <div class="form-actions">
          <a routerLink="/dashboard" class="btn btn-cancel">Cancel</a>
          <button type="submit" class="btn btn-primary" [disabled]="saving()">
            Change password
          </button>
        </div>
      </form>
    </div>
  `,
  styleUrl: './change-password.component.scss',
})
export class ChangePasswordComponent {
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);

  protected readonly passwordHint = PASSWORD_HINT;
  protected readonly saving = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      currentPassword: ['', Validators.required],
      newPassword: ['', passwordRules],
      confirmNewPassword: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );
  protected readonly f = this.form.controls;

  protected submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.auth.changePassword(this.form.getRawValue()).subscribe({
      next: () => this.notify.success('Password changed', 'Sign in with your new password.'),
      error: () => this.saving.set(false),
    });
  }
}
