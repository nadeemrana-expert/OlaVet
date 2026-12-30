import { TestPage } from '../../../../testing';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  const open = (at = '/auth/login') => TestPage.open(LoginComponent, { role: 'PetOwner', at });
  const field = (page: TestPage, id: string) =>
    page.screen.querySelector<HTMLInputElement>(`#${id}`)!;
  const fill = async (page: TestPage, id: string, value: string) => {
    field(page, id).value = value;
    field(page, id).dispatchEvent(new Event('input', { bubbles: true }));
    await page.settle();
  };
  const signIn = async (page: TestPage, password = 'secret-1') => {
    await fill(page, 'email', 'ann@example.test');
    await fill(page, 'password', password);
    await page.press('Sign in');
  };
  const refuse = async (page: TestPage, status: number, detail = '') => {
    page.request('/auth/login').flush({ detail }, { status, statusText: 'Refused' });
    await page.settle();
  };
  const button = (page: TestPage) =>
    page.screen.querySelector<HTMLButtonElement>('button[type=submit]')!;

  afterEach(() => vi.useRealTimers());

  it('does not ask the API with an empty form, and says what is missing', async () => {
    const page = await open();

    await page.press('Sign in');

    page.http.expectNone('/api/auth/login');
    expect(page.all('.error')).toEqual(['Enter your email', 'Enter your password']);
    expect(document.activeElement).toBe(field(page, 'email'));
  });

  it('says nothing when someone only passes through the fields', async () => {
    const page = await open();
    field(page, 'email').dispatchEvent(new Event('blur'));
    await page.settle();
    expect(page.all('.error')).toEqual([]);
  });

  it('opens the page someone wanted to see', async () => {
    const page = await open('/auth/login?returnUrl=%2Fpets%2F3');
    await signIn(page);

    const request = page.request('/auth/login');
    expect(request.request.body).toEqual({ email: 'ann@example.test', password: 'secret-1' });
    expect(button(page).disabled).toBe(true);

    request.flush({ accessToken: 't', roles: ['PetOwner'] });
    await page.settle();
    expect(page.url).toBe('/pets/3');
  });

  it('goes home when no page was asked for', async () => {
    const page = await open();
    await signIn(page);
    await page.answer('/auth/login', { accessToken: 't', roles: ['PetOwner'] });
    expect(page.url).toBe('/dashboard');
  });

  it('says at the password that it is wrong, until someone types', async () => {
    const page = await open();
    await signIn(page, 'wrong');
    await refuse(page, 401, 'Invalid email or password');

    expect(page.all('.error')).toEqual(["Email or password isn't right"]);
    expect(document.activeElement).toBe(field(page, 'password'));
    expect(button(page).disabled).toBe(false);

    await fill(page, 'password', 'better');
    expect(page.all('.error')).toEqual([]);
  });

  it('says when the account is locked for a while', async () => {
    const page = await open();
    await signIn(page, 'wrong');
    await refuse(page, 401, 'Account is temporarily locked after too many failed attempts.');

    expect(page.text).toContain('Wait 15 minutes');
  });

  it.each([
    [429, 'Too many tries'],
    [504, 'still waking up'],
    [500, 'went wrong on our side'],
  ])('says at the form what a %i means', async (status, text) => {
    const page = await open();
    await signIn(page);
    await refuse(page, status);

    expect(page.screen.querySelector('form [role=alert]')?.textContent).toContain(text);
  });

  it('says after four seconds that OlaVet is waking up', async () => {
    const page = await open();
    await fill(page, 'email', 'ann@example.test');
    await fill(page, 'password', 'secret-1');
    // From here on nothing may wait for the page to settle: Angular's own timers stand still too.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    button(page).click();

    await vi.advanceTimersByTimeAsync(3900);
    expect(page.text).not.toContain('waking up');
    await vi.advanceTimersByTimeAsync(200);
    expect(page.text).toContain('OlaVet is waking up after a quiet while');

    page.request('/auth/login').flush(null, { status: 401, statusText: 'Refused' });
    await vi.advanceTimersByTimeAsync(100);
    expect(page.text).not.toContain('waking up');
  });

  it('shows the password, and then offers to hide it', async () => {
    const page = await open();

    await page.press('Show password');

    expect(field(page, 'password').type).toBe('text');
    await page.press('Hide password');
    expect(field(page, 'password').type).toBe('password');
  });

  it('tells staff where their account comes from', async () => {
    expect((await open()).text).toContain('Work here? The clinic gives you your account.');
  });
});
