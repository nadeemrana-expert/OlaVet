import { TestPage } from '../../../../testing';
import { PetOwnerFormComponent } from './pet-owner-form.component';

const OWNER = {
  petOwnerId: 3,
  ownerName: 'Mahnoor Khan',
  email: 'mahnoor@example.test',
  contactNumber: '+92 300 0000101',
  homeAddress: 'House 42, Lahore',
  dateOfBirth: '1990-04-02',
  gender: 'Female',
  wallet: 1000,
};

describe('PetOwnerFormComponent', () => {
  async function type(page: TestPage, id: string, value: string) {
    const input = page.screen.querySelector<HTMLInputElement>('#' + id)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await page.settle();
  }

  it('adds an owner with an opening balance, and opens their page', async () => {
    const page = await TestPage.open(PetOwnerFormComponent, {
      role: 'Admin',
      at: '/pet-owners/new',
    });
    await page.press('Add the owner');
    expect(page.all('.error')).toEqual([
      'Enter a name, up to 100 characters',
      'Enter an email address, like name@example.com',
      'Enter a phone number, like +92 300 1234567',
    ]);
    page.http.verify();

    await type(page, 'ownerName', 'Mahnoor Khan');
    await type(page, 'email', 'mahnoor@example.test');
    await type(page, 'contactNumber', '+92 300 0000101');
    await type(page, 'openingBalance', '2500');
    await page.press('Add the owner');
    const request = page.request('/petowners');
    expect(request.request.body).toMatchObject({
      ownerName: 'Mahnoor Khan',
      contactNumber: '+92 300 0000101',
      initialWalletBalance: 2500,
    });
    request.flush(OWNER);
    await page.settle();
    expect(page.url).toBe('/pet-owners/3');
  });

  it('changes the details, and sends back what it does not ask for', async () => {
    const page = await TestPage.open(PetOwnerFormComponent, {
      role: 'Admin',
      at: '/pet-owners/3/edit',
      path: 'pet-owners/:id/edit',
    });
    await page.answer('/petowners/3', OWNER);
    expect(page.text).not.toContain('Opening balance');
    await type(page, 'homeAddress', '');
    await page.press('Save');
    const request = page.request('/petowners/3');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      ownerName: 'Mahnoor Khan',
      email: 'mahnoor@example.test',
      contactNumber: '+92 300 0000101',
      homeAddress: undefined,
      dateOfBirth: '1990-04-02',
      gender: 'Female',
    });
  });
});
