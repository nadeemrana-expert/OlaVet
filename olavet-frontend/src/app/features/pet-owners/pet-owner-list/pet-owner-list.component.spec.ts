import { TestPage, pageOf } from '../../../../testing';
import { PetOwnerListComponent } from './pet-owner-list.component';

const OWNER = {
  petOwnerId: 3,
  ownerName: 'Mahnoor Khan',
  email: 'mahnoor@example.test',
  contactNumber: '+92 300 0000101',
  createdDate: '2025-10-23T08:00:00Z',
};

describe('PetOwnerListComponent', () => {
  it('shows an admin how to reach each owner, since when, and what is in the wallet', async () => {
    const page = await TestPage.open(PetOwnerListComponent, {
      role: 'Admin',
      session: { permissions: ['petowners.create'] },
      at: '/pet-owners',
    });
    const query = await page.answer('/petowners', pageOf([{ ...OWNER, wallet: 14685 }]));
    expect(query).toEqual({ page: '1', pageSize: '20' });
    expect(page.all('h1')).toEqual(['Pet owners']);
    expect(page.all('tbody td')).toEqual([
      'Mahnoor Khan',
      '+92 300 0000101',
      'mahnoor@example.test',
      '23 Oct 2025',
      'Rs 14,685',
      '',
    ]);
    expect(page.text).toContain('Add an owner');
  });

  it('shows a vet their clients, without a wallet', async () => {
    const page = await TestPage.open(PetOwnerListComponent, { role: 'Vet', at: '/pet-owners' });
    await page.answer('/petowners', pageOf([{ ...OWNER, wallet: null }]));
    expect(page.all('h1')).toEqual(['Clients']);
    expect(page.all('th')).toEqual(['Name', 'Phone', 'Email', 'Open']);
    expect(page.text).not.toContain('Add an owner');
  });

  it('searches for the term in the address', async () => {
    const at = '/pet-owners?search=mah';
    const page = await TestPage.open(PetOwnerListComponent, { role: 'Admin', at });
    expect(await page.answer('/petowners/search', [])).toEqual({ term: 'mah' });
    expect(page.text).toContain('No name or email has “mah” in it.');
  });
});
