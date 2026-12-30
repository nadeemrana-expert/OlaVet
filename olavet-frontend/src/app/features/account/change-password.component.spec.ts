import { TestPage } from '../../../testing';
import { ChangePasswordComponent } from './change-password.component';

describe('ChangePasswordComponent', () => {
  const open = () =>
    TestPage.open(ChangePasswordComponent, { role: 'Vet', at: '/account/password' });
  const field = (page: TestPage, id: string) =>
    page.screen.querySelector<HTMLInputElement>(`#${id}`)!;
  const fill = async (page: TestPage, id: string, value: string) => {
    field(page, id).value = value;
    field(page, id).dispatchEvent(new Event('input', { bubbles: true }));
    field(page, id).dispatchEvent(new Event('blur'));
    await page.settle();
  };
  const fillIn = async (page: TestPage) => {
    await fill(page, 'currentPassword', 'Old-secret1');
    await fill(page, 'newPassword', 'New-secret1');
    await fill(page, 'confirmNewPassword', 'New-secret1');
  };

  it('changes the password, and sends to the sign-in page', async () => {
    const page = await open();
    await fillIn(page);

    await page.press('Change password');

    const request = page.request('/auth/change-password');
    expect(request.request.body).toEqual({
      currentPassword: 'Old-secret1',
      newPassword: 'New-secret1',
      confirmNewPassword: 'New-secret1',
    });
    request.flush(null);
    await page.settle();
    expect(page.url).toBe('/auth/login');
  });

  it('says what is missing', async () => {
    const page = await open();
    await page.press('Change password');

    page.http.expectNone('/api/auth/change-password');
    expect(page.all('.error')).toEqual([
      'Enter your current password',
      'Choose a password',
      'Enter the new password again',
    ]);
  });

  it('does not take the current password for a new one, nor two that differ', async () => {
    const page = await open();
    await fillIn(page);
    await fill(page, 'newPassword', 'Old-secret1');

    expect(page.all('.error')).toEqual([
      'This is your current password',
      'The two passwords differ',
    ]);
  });

  it('says at the field that the current password is wrong, until someone types', async () => {
    const page = await open();
    await fillIn(page);
    await page.press('Change password');
    page
      .request('/auth/change-password')
      .flush({ detail: 'Current password is incorrect' }, { status: 400, statusText: 'Refused' });
    await page.settle();

    expect(page.all('.error')).toEqual(["This isn't your current password"]);
    expect(document.activeElement).toBe(field(page, 'currentPassword'));

    await fill(page, 'currentPassword', 'Old-secret2');
    expect(page.all('.error')).toEqual([]);
  });
});
