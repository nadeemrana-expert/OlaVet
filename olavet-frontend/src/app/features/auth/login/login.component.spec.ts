import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { LoginComponent } from './login.component';
import { AuthResponse } from '../../../core/models';

const session: AuthResponse = {
  userId: 1,
  email: 'ann@example.test',
  firstName: 'Ann',
  lastName: 'Owner',
  accessToken: 'token',
  accessTokenExpiry: new Date(Date.now() + 15 * 60_000).toISOString(),
  roles: ['PetOwner'],
  permissions: [],
};

describe('LoginComponent', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'login', component: LoginComponent }]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify());

  const open = async (url: string) => {
    await harness.navigateByUrl(url, LoginComponent);
    return harness.routeNativeElement as HTMLElement;
  };

  const type = (el: HTMLElement, selector: string, value: string) => {
    const input = el.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };

  const submit = async (el: HTMLElement) => {
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await harness.fixture.whenStable();
  };

  const submitButton = (el: HTMLElement) =>
    el.querySelector<HTMLButtonElement>('button[type="submit"]')!;

  it('does not post an invalid form, and shows why', async () => {
    const el = await open('/login');

    await submit(el);

    http.expectNone('/api/auth/login');
    expect(el.textContent).toContain('Email is required');
  });

  it('goes to the returnUrl after signing in', async () => {
    const el = await open('/login?returnUrl=%2Fpets%2F3');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    type(el, '#email', 'ann@example.test');
    type(el, '#password', 'secret-1');

    await submit(el);
    expect(submitButton(el).disabled).toBe(true);
    http.expectOne('/api/auth/login').flush(session);

    expect(navigate).toHaveBeenCalledWith('/pets/3');
  });

  it('goes to the dashboard when there is no returnUrl', async () => {
    const el = await open('/login');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    type(el, '#email', 'ann@example.test');
    type(el, '#password', 'secret-1');

    await submit(el);
    http.expectOne('/api/auth/login').flush(session);

    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('lets the user try again after a failed sign-in', async () => {
    const el = await open('/login');
    type(el, '#email', 'ann@example.test');
    type(el, '#password', 'wrong-password');

    await submit(el);
    http
      .expectOne('/api/auth/login')
      .flush({ title: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });
    await harness.fixture.whenStable();

    expect(submitButton(el).disabled).toBe(false);
    expect(submitButton(el).textContent).toContain('Sign In');
  });
});
