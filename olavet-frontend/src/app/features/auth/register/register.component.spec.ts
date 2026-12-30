import { TestPage } from '../../../../testing';
import { RegisterComponent } from './register.component';

describe('RegisterComponent', () => {
  const open = (at = '/auth/register') =>
    TestPage.open(RegisterComponent, { role: 'PetOwner', at });
  const field = (page: TestPage, id: string) =>
    page.screen.querySelector<HTMLInputElement>(`#${id}`)!;
  const fill = async (page: TestPage, id: string, value: string) => {
    field(page, id).value = value;
    field(page, id).dispatchEvent(new Event('input', { bubbles: true }));
    field(page, id).dispatchEvent(new Event('blur'));
    await page.settle();
  };
  const ann = {
    firstName: 'Ann',
    lastName: 'Zoë-Khan',
    email: 'ann@example.test',
    phoneNumber: '+92 300 1234567',
    password: 'Secret123!',
    confirmPassword: 'Secret123!',
  };
  const fillIn = async (page: TestPage) => {
    for (const [id, value] of Object.entries(ann)) await fill(page, id, value);
    page.screen.querySelector<HTMLInputElement>('[type=checkbox]')!.click();
    await page.settle();
  };
  const refuse = async (page: TestPage, status: number) => {
    page.request('/auth/register').flush(null, { status, statusText: 'Refused' });
    await page.settle();
  };

  it('creates the account and opens the page someone wanted to see', async () => {
    const page = await open('/auth/register?returnUrl=%2Fvets%2F2');
    await fillIn(page);

    await page.press('Create account');

    const request = page.request('/auth/register');
    expect(request.request.body).toEqual({ ...ann, gdprConsent: true });
    request.flush({ accessToken: 't', roles: ['PetOwner'] });
    await page.settle();
    expect(page.url).toBe('/vets/2');
  });

  it('says everything that is missing, and goes to the first of it', async () => {
    const page = await open();

    await page.press('Create account');

    page.http.expectNone('/api/auth/register');
    expect(page.all('.error')).toEqual([
      'Enter your first name',
      'Enter your last name',
      'Enter your email',
      'Choose a password',
      'Enter the password again',
      'Without this there can be no account',
    ]);
    expect(document.activeElement).toBe(field(page, 'firstName'));
  });

  it.each([
    ['firstName', 'R2D2', 'Use letters'],
    ['email', 'ann', 'Enter an email like'],
    ['phoneNumber', '123', 'Enter a number like'],
  ])('checks %s as the API does', async (id, value, error) => {
    const page = await open();
    await fill(page, id, value);
    expect(page.text).toContain(error);
  });

  it('ticks off the rules for the password while someone types', async () => {
    const page = await open();
    expect(page.text).toContain('At least 8 characters');

    await fill(page, 'password', 'secret12');

    expect(page.all('li.met')).toEqual([
      '8 characters is in it',
      'lower case is in it',
      'a number is in it',
    ]);
    expect(page.all('li:not(.met)')).toEqual(['upper case is missing', 'a symbol is missing']);
    expect(page.all('.error')).toEqual(['Still missing: upper case, a symbol']);
  });

  it('compares the two passwords once both are there', async () => {
    const page = await open();
    await fill(page, 'password', 'Secret123!');
    await fill(page, 'confirmPassword', '');
    expect(page.all('.error')).toEqual(['Enter the password again']);

    await fill(page, 'confirmPassword', 'Secret124!');
    expect(page.all('.error')).toEqual(['The two passwords differ']);

    await fill(page, 'confirmPassword', 'Secret123!');
    expect(page.all('.error')).toEqual([]);
  });

  it('shows both passwords at once', async () => {
    const page = await open();
    await page.press('Show password');
    expect([field(page, 'password').type, field(page, 'confirmPassword').type]).toEqual([
      'text',
      'text',
    ]);
  });

  it('says at the email that it has an account, until it changes', async () => {
    const page = await open();
    await fillIn(page);
    await page.press('Create account');
    await refuse(page, 409);

    expect(page.all('.error')).toEqual([
      'This email is with us already. Ask the clinic if you never made an account, or sign in',
    ]);
    expect(document.activeElement).toBe(field(page, 'email'));

    await fill(page, 'email', 'ann2@example.test');
    expect(page.all('.error')).toEqual([]);
  });

  it('says at the form that there were too many tries', async () => {
    const page = await open();
    await fillIn(page);
    await page.press('Create account');
    await refuse(page, 429);

    expect(page.all('form [role=alert]')).toEqual([
      'Too many tries. Wait a few minutes, then try again.',
    ]);
  });

  it('says what comes next, and nothing about staff', async () => {
    const page = await open();
    expect(page.text).toContain('Next, add your pet.');
    expect(page.text).not.toContain('Work here?');
  });
});
