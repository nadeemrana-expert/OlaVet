import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { PasswordFieldComponent } from '../../../shared/components/password-field/password-field.component';
import { emailError, errorFocus, failureText, isWrong, showErrors } from '../auth-form';
import { AuthLayoutComponent } from '../auth-layout/auth-layout.component';
import { WakingUpComponent } from '../waking-up.component';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    AuthLayoutComponent,
    PasswordFieldComponent,
    WakingUpComponent,
  ],
  templateUrl: './login.component.html',
  styleUrl: '../auth-form.scss',
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly returnUrl =
    inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl') || '/dashboard';
  private readonly focusError = errorFocus();

  // No rules for the password here: it may be older than they are, and the API asks for none either.
  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  protected readonly f = this.form.controls;
  protected readonly submitting = signal(false);
  /** Why the API didn't let them in. */
  private readonly refusal = signal<string | null>(null);
  protected readonly failure = signal<string | null>(null);

  protected emailError(): string | null {
    return emailError(this.f.email);
  }
  protected passwordError(): string | null {
    return isWrong(this.f.password) ? 'Enter your password' : this.refusal();
  }
  protected clearRefusal(): void {
    this.refusal.set(null);
    this.failure.set(null);
  }

  protected onSubmit(): void {
    if (this.submitting()) return;
    this.clearRefusal();
    if (this.form.invalid) {
      showErrors(this.form);
      this.focusError();
      return;
    }

    this.submitting.set(true);
    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => this.router.navigateByUrl(this.returnUrl),
      error: (error: unknown) => {
        this.submitting.set(false);
        if (error instanceof HttpErrorResponse && error.status === 401) {
          // Five wrong passwords lock the account for a quarter of an hour; only the API's text tells the two apart.
          const locked = /locked/i.test(error.error?.detail ?? '');
          this.refusal.set(
            locked
              ? 'Too many wrong passwords. Wait 15 minutes, then try again.'
              : "Email or password isn't right",
          );
          this.focusError();
        } else {
          this.failure.set(failureText(error));
        }
      },
    });
  }
}
