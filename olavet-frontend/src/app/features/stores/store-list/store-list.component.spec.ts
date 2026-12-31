import { StoreListComponent } from './store-list.component';
import { Store } from '../../../core/models';
import { TestPage, pageOf } from '../../../../testing';

const store = (storeId: number, more: Partial<Store> = {}): Store => ({
  storeId,
  storeName: `Pharmacy ${storeId}`,
  storeAddress: 'Shop 14, G1 Market, Lahore',
  contactNumber: '+92 42 0000 0301',
  openingTime: '09:00',
  closingTime: '22:00',
  isActive: true,
  averageRating: 4.5,
  reviewCount: 2,
  ...more,
});

describe('StoreListComponent', () => {
  // 10:00 AM at the clinic.
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  const open = (role = 'PetOwner', at = '/stores') =>
    TestPage.open(StoreListComponent, { role, at });

  it('tells an owner which pharmacies are open, and leads to their shops', async () => {
    const page = await open();
    expect(
      await page.answer(
        '/stores',
        pageOf([
          store(1),
          store(2, { openingTime: '11:00' }),
          store(3, { openingTime: undefined, closingTime: undefined }),
        ]),
      ),
    ).toEqual({ page: '1', pageSize: '20' });
    expect(page.all('h1')).toEqual(['Pharmacies']);
    expect(page.all('.about')).toEqual(['Open until 10:00 PM', 'Closed, opens at 11:00 AM', '']);
    expect(page.all('li')[0]).toBe(
      'Pharmacy 1 Open until 10:00 PM Shop 14, G1 Market, Lahore ★ 4.5 out of 5, 2 reviews',
    );
    expect(page.screen.querySelector('app-search-box')).toBeNull();
    await page.press('Pharmacy 2');
    expect(page.url).toBe('/stores/2');
  });

  it('searches with the term in the address, and gets back to all of them', async () => {
    const page = await open('PetOwner', '/stores?search=zzz');
    expect(await page.answer('/stores/search', [])).toEqual({ term: 'zzz' });
    expect(page.text).toContain('No pharmacy fits this search.');
    await page.press('Clear the search');
    await page.answer('/stores', pageOf([store(1)]));
    expect(page.all('li')).toHaveLength(1);
  });

  it('gives an admin a table with the hours', async () => {
    const page = await open('Admin');
    await page.answer('/stores', pageOf([store(1)]));
    expect(page.all('tbody tr')).toEqual([
      'Pharmacy 1 +92 42 0000 0301 Shop 14, G1 Market, Lahore 9:00 AM to 10:00 PM ' +
        '★ 4.5 out of 5, 2 reviews',
    ]);
  });

  it('marks the closed ones for an admin', async () => {
    const page = await open('Admin');
    await page.answer('/stores', pageOf([store(1), store(2, { isActive: false })]));
    expect(page.all('tbody tr').map((row) => row.includes('Closed'))).toEqual([false, true]);
  });
});
