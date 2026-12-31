import { LabListComponent } from './lab-list.component';
import { Lab } from '../../../core/models';
import { TestPage, pageOf } from '../../../../testing';

const lab = (labId: number, more: Partial<Lab> = {}): Lab => ({
  labId,
  labName: `Lab ${labId}`,
  labAddress: '204-R1, Johar Town, Lahore',
  contactNumber: '+92 42 0000 0203',
  specialization: 'Blood tests',
  discount: 0,
  isActive: true,
  averageRating: 4.5,
  reviewCount: 2,
  ...more,
});
const nine = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((id) => lab(id));

describe('LabListComponent', () => {
  const open = (role = 'PetOwner', at = '/labs') => TestPage.open(LabListComponent, { role, at });

  it('lets an owner compare the labs, without a search box for a few', async () => {
    const page = await open();
    await page.answer('/labs', pageOf([lab(1, { discount: 10 }), lab(2, { reviewCount: 0 })]));
    expect(page.all('h1')).toEqual(['Labs']);
    expect(page.text).not.toContain('Add a lab');
    expect(page.all('li')).toEqual([
      'Lab 1 Blood tests 204-R1, Johar Town, Lahore ★ 4.5 out of 5, 2 reviews 10% off',
      'Lab 2 Blood tests 204-R1, Johar Town, Lahore No reviews yet',
    ]);
    expect(page.screen.querySelector('app-search-box')).toBeNull();
    await page.press('Lab 2');
    expect(page.url).toBe('/labs/2');
  });

  it('searches with the term in the address, and gets back to all of them', async () => {
    const page = await open('PetOwner', '/labs?search=zzz');
    expect(await page.answer('/labs/search', [])).toEqual({ term: 'zzz' });
    expect(page.text).toContain('No lab fits this search.');
    await page.press('Clear the search');
    expect(page.url).toBe('/labs');
    expect(await page.answer('/labs', pageOf(nine))).toEqual({ page: '1', pageSize: '20' });
    expect(page.all('li')).toHaveLength(9);
  });

  it('turns the pages of a long list', async () => {
    const page = await open();
    await page.answer('/labs', { ...pageOf(nine), totalCount: 49, totalPages: 3, hasNext: true });
    await page.press('Next');
    expect(page.url).toBe('/labs?page=2');
    expect(await page.answer('/labs', pageOf(nine))).toMatchObject({ page: '2' });
  });

  it('gives an admin a table to look one up in', async () => {
    const page = await open('Admin');
    await page.answer('/labs', pageOf([lab(1, { discount: 10 }), lab(2)]));
    expect(page.all('tbody tr')[0]).toBe(
      'Lab 1 +92 42 0000 0203 Blood tests 204-R1, Johar Town, Lahore ' +
        '★ 4.5 out of 5, 2 reviews 10%',
    );
    expect(page.all('[data-label=Discount]')).toEqual(['10%', 'None']);
    expect(page.screen.querySelector('tbody a')!.getAttribute('href')).toBe('/labs/1');
    await page.press('Add a lab');
    expect(page.url).toBe('/labs/new');
  });

  it('marks the closed ones for an admin', async () => {
    const page = await open('Admin');
    await page.answer('/labs', pageOf([lab(1), lab(2, { isActive: false })]));
    expect(page.all('tbody tr').map((row) => row.includes('Closed'))).toEqual([false, true]);
  });
});
