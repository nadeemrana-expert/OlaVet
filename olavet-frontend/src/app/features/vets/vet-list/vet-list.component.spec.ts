import { VetListComponent } from './vet-list.component';
import { Vet } from '../../../core/models';
import { TestPage, pageOf, textOf } from '../../../../testing';

const vet = (vetId: number, more: Partial<Vet> = {}): Vet => ({
  vetId,
  vetName: `Dr. Number ${vetId}`,
  specialization: 'Surgery',
  yearsOfExperience: 12,
  clinicLocation: 'The Cat Clinic, 5 Street 12, Lahore',
  fee: 2500,
  contactNumber: '+92 42 0000 0101',
  isActive: true,
  takesBookings: true,
  averageRating: 4.5,
  reviewCount: 2,
  nextAvailableAt: '2026-12-30T10:30:00Z',
  ...more,
});
/** Too many for one screen, so the filters are there. */
const nine = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((id) => vet(id));

describe('VetListComponent', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  const open = (role = 'PetOwner', at = '/vets', permissions: string[] = []) =>
    TestPage.open(VetListComponent, { role, at, session: { permissions } });
  const choose = async (page: TestPage, label: string, value: string) => {
    const select = page.screen.querySelector<HTMLSelectElement>(`select[aria-label=${label}]`)!;
    select.value = value;
    select.dispatchEvent(new Event('change'));
    await page.settle();
  };

  it('tells an owner what each vet is good at, what they cost and when they are free next', async () => {
    const page = await open();
    expect(page.text).toContain('Loading: Vets');
    expect(await page.answer('/vets', pageOf([vet(1, { vetName: 'Dr. Bilal Ahmed' })]))).toEqual({
      sort: 'name',
      page: '1',
      pageSize: '20',
    });
    expect(page.all('h1')).toEqual(['Find a vet']);
    expect(page.all('li')).toEqual([
      "Dr. Bilal Ahmed Surgery, 12 years' experience The Cat Clinic, 5 Street 12, Lahore " +
        '★ 4.5 out of 5, 2 reviews Fee per visit: Rs 2,500 ' +
        'Next free time Book Dr. Bilal Ahmed, next free time: Today, 3:30 PM',
    ]);
    expect(page.screen.querySelector('.row-title a')!.getAttribute('href')).toBe('/vets/1');
  });

  it('books the next free time from the row', async () => {
    const page = await open();
    await page.answer('/vets', pageOf([vet(4)]));
    await page.press('Today, 3:30 PM');
    expect(page.url).toBe('/appointments/new?vetId=4&at=2026-12-30T10:30:00Z');
  });

  it('says when a vet has nothing free', async () => {
    const page = await open();
    await page.answer('/vets', pageOf([vet(1, { nextAvailableAt: null, reviewCount: 0 })]));
    expect(page.all('.next')).toEqual(['Nothing free in the next two weeks']);
    expect(page.text).toContain('No reviews yet');
  });

  it('offers no filters for a list that fits on one screen', async () => {
    const page = await open();
    await page.answer('/vets', pageOf(nine.slice(1)));
    expect(page.all('select')).toEqual([]);
    expect(page.screen.querySelector('app-search-box')).toBeNull();
  });

  it('filters and orders the list, and keeps both in the address', async () => {
    const page = await open();
    await page.answer('/vets', pageOf(nine));
    await page.answer('/vets/specializations', ['Cats', 'Surgery']);

    await choose(page, 'Specialization', 'Cats');
    await choose(page, 'Order', 'fee');
    expect(page.url).toBe('/vets?specialization=Cats&sort=fee');
    expect(await page.answer('/vets', pageOf([vet(5)]), { sort: 'fee' })).toMatchObject({
      specialization: 'Cats',
    });
    // One vet would need no filters, but these brought the reader here.
    expect(page.screen.querySelector('app-search-box')).not.toBeNull();
  });

  it('opens with the filters it was linked with, and can clear them', async () => {
    const page = await open('PetOwner', '/vets?search=johar&specialization=Cats&sort=distance');
    expect(await page.answer('/vets', pageOf([]))).toEqual({
      search: 'johar',
      specialization: 'Cats',
      page: '1',
      pageSize: '20', // and no order: the API knows none by distance
    });
    const box = page.screen.querySelector<HTMLInputElement>('input[type=search]')!;
    expect(box.value).toBe('johar');
    expect(page.text).toContain('No vet fits this search and specialization');

    await page.press('Clear the filters');
    await page.answer('/vets', pageOf(nine));
    expect(page.all('li')).toHaveLength(9);
    expect(box.value).toBe('');
  });

  it('drops the answer to an older query when a newer one is sent', async () => {
    const page = await open();
    await page.answer('/vets', pageOf(nine));
    await choose(page, 'Order', 'rating');
    const older = page.request('/vets', { sort: 'rating' });
    await choose(page, 'Order', 'fee');
    expect(older.cancelled).toBe(true);
    await page.answer('/vets', pageOf([vet(7)]), { sort: 'fee' });
    expect(page.all('.row-title')).toEqual(['Dr. Number 7']);
  });

  it('turns the pages of a long list', async () => {
    const page = await open('PetOwner', '/vets?page=2');
    const second = { ...pageOf(nine), totalCount: 49, page: 2, totalPages: 3 };
    expect(await page.answer('/vets', second)).toMatchObject({ page: '2' });
    await page.press('Next');
    expect(await page.answer('/vets', { ...second, page: 3 })).toMatchObject({ page: '3' });
  });

  it('offers another try when it could not be loaded', async () => {
    const page = await open();
    await page.fail('/vets');
    await page.press('Try again');
    await page.answer('/vets', pageOf([vet(1)]));
    expect(page.all('.row-title')).toEqual(['Dr. Number 1']);
  });

  it('gives an admin a table to look vets up in, with those whose account is closed', async () => {
    const page = await open('Admin');
    await page.answer(
      '/vets',
      pageOf([
        vet(1),
        vet(2, { takesBookings: false, nextAvailableAt: null }),
        vet(3, { nextAvailableAt: null }),
      ]),
    );
    expect(page.all('h1')).toEqual(['Vets']);
    const rows = [...page.screen.querySelectorAll('tbody tr')];
    expect(rows.map((row) => textOf(row.querySelector('[data-label="Next free time"]')))).toEqual([
      'Today, 3:30 PM',
      'Account closed',
      'Nothing in two weeks',
    ]);
    expect(textOf(rows[0])).toBe(
      'Dr. Number 1 +92 42 0000 0101 Surgery Today, 3:30 PM ★ 4.5 out of 5, 2 reviews Rs 2,500',
    );
    expect(rows[0].querySelector('a')!.getAttribute('href')).toBe('/vets/1');
  });

  it('offers "Add a vet" only to users allowed to create vets', async () => {
    const reader = await open('Admin', '/vets', ['vets.read']);
    expect(reader.text).not.toContain('Add a vet');
  });
  it('leads to the form for a new vet', async () => {
    const page = await open('Admin', '/vets', ['vets.read', 'vets.create']);
    await page.press('Add a vet');
    expect(page.url).toBe('/vets/new');
  });
});
