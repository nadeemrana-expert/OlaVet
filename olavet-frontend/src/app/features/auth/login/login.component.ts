import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { AuthLayoutComponent } from '../auth-layout/auth-layout.component';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, AuthLayoutComponent, IconComponent],
  templateUrl: './login.component.html',
  styleUrl: '../auth-form.scss',
})
export class LoginComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly notify = inject(NotificationService);

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });
  protected readonly f = this.form.controls;
  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);
  private readonly returnUrl: string =
    this.route.snapshot.queryParamMap.get('returnUrl') || '/dashboard';

  protected togglePassword(): void {
    this.showPassword.update((shown) => !shown);
  }

  protected onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => {
        this.notify.success('Welcome back!', 'You have successfully logged in.');
        this.router.navigateByUrl(this.returnUrl);
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        // The error interceptor toasts every failure except 401 (wrong credentials), so only that one is
        // reported here; otherwise a 400 or 429 would show two toasts.
        if (err instanceof HttpErrorResponse && err.status === 401) {
          // The API answers with problem details; `detail` says why when there is more to say.
          this.notify.error('Login Failed', err.error?.detail || 'Invalid email or password.');
        }
      },
    });
  }
}
