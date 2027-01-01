import { InventoryItem, StoreWithInventory } from '../../../core/models';
import { TestPage, textOf } from '../../../../testing';
import { NotificationService } from '../../../core/services/notification.service';
import { TestBed } from '@angular/core/testing';
import { StoreDetailComponent } from './store-detail.component';

const item = (medicineId: number, medicineName: string, more: Partial<InventoryItem> = {}) =>
  ({
    inventoryId: medicineId,
    medicineId,
    medicineName,
    price: 250,
    listPrice: 250,
    quantity: 40,
    requiresPrescription: false,
    ...more,
  }) as InventoryItem;
const amoxicillin = item(4, 'Amoxicillin', { mg: 250, price: 600, requiresPrescription: true });
const shampoo = item(6, 'Flea shampoo', { quantity: 3 });
const gel = item(7, 'Eye gel', { quantity: 0 });

const pharmacy = (inventory: InventoryItem[]) =>
  ({
    storeId: 3,
    storeName: 'Care Pharmacy',
    storeAddress: '22 MM Alam Road, Lahore',
    contactNumber: '+92 42 0000 0301',
    openingTime: '09:00',
    closingTime: '22:00',
    averageRating: 4.5,
    reviewCount: 2,
    isActive: true,
    inventory,
  }) as StoreWithInventory;

const review = {
  reviewId: 2,
  rating: 4,
  comments: 'Quick.',
  ownerName: 'Nida',
  reviewDateTime: '2026-11-01T09:00:00Z',
};

describe('StoreDetailComponent', () => {
  // 2:10 PM in the clinic
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T09:10:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  const visit = (role: string, session = {}) =>
    TestPage.open(StoreDetailComponent, { role, session, at: '/stores/3', path: 'stores/:id' });

  async function shop({
    inventory = [gel, amoxicillin, shampoo],
    wallet = 5000,
    homeAddress = 'House 42, Lahore',
  }: { inventory?: InventoryItem[]; wallet?: number; homeAddress?: string } = {}) {
    const page = await visit('PetOwner', { petOwnerId: 8 });
    await page.answer('/stores/3/inventory', pharmacy(inventory));
    await page.answer('/petowners/8', { petOwnerId: 8, ownerName: 'Ann', wallet, homeAddress });
    await page.answer('/stores/3/reviews', [
      { reviewId: 1, rating: 5, ownerName: 'Asad', reviewDateTime: '2026-12-01T09:00:00Z' },
      review,
    ]);
    return page;
  }
  const row = (page: TestPage, name: string) =>
    [...page.screen.querySelectorAll('app-shop .rows > li')].find((li) =>
      textOf(li).startsWith(name),
    )!;
  const add = (page: TestPage, name: string) => page.press('Add', row(page, name));
  const step = async (page: TestPage, name: string, button: 'One more' | 'One less') => {
    row(page, name).querySelector<HTMLElement>(`[aria-label="${button}"]`)!.click();
    await page.settle();
  };
  const type = async (page: TestPage, selector: string, value: string) => {
    const field = page.screen.querySelector<HTMLInputElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('change'));
    await page.settle();
  };
  const bill = (page: TestPage) => page.all('.side .panel')[0];
  const payButton = (page: TestPage) =>
    page.screen.querySelector<HTMLButtonElement>('.panel .btn-primary')!;

  it('shows what there is, the sold-out last and without a button', async () => {
    const page = await shop();
    expect(page.all('h1')).toEqual(['Care Pharmacy']);
    expect(page.all('.meta')[0]).toContain('Open until 10:00 PM');
    expect(page.screen.querySelector('.meta a')?.getAttribute('href')).toBe('tel:+924200000301');
    expect(page.all('app-shop .rows > li')).toEqual([
      'Amoxicillin 250 mg Prescription required Rs 600 Add Amoxicillin 250 mg',
      'Flea shampoo Only 3 left Rs 250 Add Flea shampoo',
      'Eye gel Rs 250 Sold out',
    ]);
    expect(page.all('app-review-rows li').join()).toContain('Quick.');
    expect(page.all('app-review-rows li')).toHaveLength(1); // stars alone say nothing here
    expect(bill(page)).toBe('Your order Add what your pet needs. Your wallet has Rs 5,000.');
    expect(page.screen.querySelector('app-search-box')).toBeNull();
  });

  it('adds up the order, sends it to the home address, and opens it', async () => {
    const page = await shop();
    await add(page, 'Amoxicillin');
    await step(page, 'Amoxicillin', 'One more');
    await add(page, 'Flea shampoo');
    expect(bill(page)).toContain(
      '2 × Amoxicillin 250 mg Rs 1,200 Flea shampoo Rs 250 Total Rs 1,450',
    );
    expect(bill(page)).toContain('checks the prescription');

    await page.press('Order and pay Rs 1,450');
    const post = page.request('/orders');
    expect(post.request.body).toEqual({
      petOwnerId: 8,
      storeId: 3,
      items: [
        { medicineId: 4, quantity: 2 },
        { medicineId: 6, quantity: 1 },
      ],
      deliveryAddress: 'House 42, Lahore',
      expectedTotal: 1450,
    });
    expect(payButton(page).disabled).toBe(true);
    const said = vi.spyOn(TestBed.inject(NotificationService), 'success');
    post.flush({ medicineOrderId: 42, totalAmount: 1450 });
    await vi.waitFor(() => expect(page.url).toBe('/orders/42'));
    expect(said.mock.calls[0][0]).toBe('Order placed');
  });

  it('takes no more than there are, and gives "Add" back at none', async () => {
    const page = await shop();
    await add(page, 'Flea shampoo');
    const field = () =>
      page.screen.querySelector<HTMLInputElement>('[aria-label="Quantity of Flea shampoo"]')!;
    await type(page, '[aria-label="Quantity of Flea shampoo"]', '9');
    expect(field().value).toBe('3');
    await step(page, 'Flea shampoo', 'One more');
    expect(field().value).toBe('3');
    await type(page, '[aria-label="Quantity of Flea shampoo"]', 'abc');
    expect(field().value).toBe('3');
    await type(page, '[aria-label="Quantity of Flea shampoo"]', '1');
    await step(page, 'Flea shampoo', 'One less');
    expect(textOf(row(page, 'Flea shampoo'))).toContain('Add');
    expect(textOf(document.activeElement)).toBe('Add Flea shampoo'); // the keyboard goes on from there
    expect(bill(page)).not.toContain('Total');
  });

  it("keeps to the API's hundred of one medicine", async () => {
    const page = await shop({ inventory: [item(9, 'Bandage', { quantity: 500 })] });
    await add(page, 'Bandage');
    await type(page, '[aria-label="Quantity of Bandage"]', '300');
    expect(textOf(row(page, 'Bandage'))).toContain('At most 100 in one order');
    expect(bill(page)).toContain('100 × Bandage');
  });

  it("says how much the wallet lacks, and doesn't order", async () => {
    const page = await shop({ wallet: 500 });
    await add(page, 'Amoxicillin');
    expect(bill(page)).toContain('Rs 100 short. The clinic can top it up.');
    expect(payButton(page).disabled).toBe(true);
  });

  it('asks where to when there is no address', async () => {
    const page = await shop({ homeAddress: '' });
    await add(page, 'Flea shampoo');
    expect(bill(page)).toContain('Say where it should go');
    expect(payButton(page).disabled).toBe(true);
    await type(page, '#address', ' 5 Mall Road ');
    await page.press('Order and pay Rs 250');
    expect(page.request('/orders').request.body.deliveryAddress).toBe('5 Mall Road');
  });

  it('says what changed when something sold out meanwhile, and keeps the rest', async () => {
    const page = await shop();
    await add(page, 'Amoxicillin');
    await add(page, 'Flea shampoo');
    await step(page, 'Flea shampoo', 'One more');
    await page.press('Order and pay');
    await page.fail('/orders', 409);
    await page.answer('/petowners/8', { petOwnerId: 8, wallet: 5000 });
    await page.answer(
      '/stores/3/inventory',
      pharmacy([
        { ...amoxicillin, quantity: 0 },
        { ...shampoo, quantity: 1 },
      ]),
    );
    expect(page.all('[role=alert]')).toEqual([
      'Amoxicillin 250 mg has just sold out, so it is no longer in your order. ' +
        'Only 1 of Flea shampoo is left, so your order has 1 now.',
    ]);
    expect(bill(page)).toContain('Total Rs 250');
  });

  it("gives the API's reason when the stock isn't it", async () => {
    const page = await shop();
    await add(page, 'Flea shampoo');
    await page.press('Order and pay');
    page
      .request('/orders')
      .flush({ detail: 'The reason.' }, { status: 400, statusText: 'Bad Request' });
    await page.settle();
    await page.answer('/petowners/8', { petOwnerId: 8, wallet: 5000 });
    await page.answer('/stores/3/inventory', pharmacy([shampoo]));
    expect(page.all('[role=alert]')).toEqual(['The reason.']);
  });

  it('finds a medicine by name when there are many', async () => {
    const many = Array.from({ length: 9 }, (_, i) => item(20 + i, `Drops ${i}`));
    const page = await shop({ inventory: [...many, shampoo] });
    vi.useRealTimers(); // the search box waits for the typing to pause
    await type(page, 'app-search-box input', 'FLEA');
    await vi.waitFor(() => expect(page.all('app-shop .rows .row-title')).toEqual(['Flea shampoo']));
    await type(page, 'app-search-box input', 'aspirin');
    await vi.waitFor(() =>
      expect(page.text).toContain('No medicine here has "aspirin" in its name.'),
    );
  });

  it('sells nothing once it is closed', async () => {
    const page = await visit('PetOwner', { petOwnerId: 8 });
    await page.answer('/stores/3/inventory', { ...pharmacy([amoxicillin]), isActive: false });
    expect(page.all('.notice')).toEqual([
      'Care Pharmacy is closed and takes no new orders. Find another pharmacy',
    ]);
    expect(page.text).not.toContain('Open until');
    expect(page.screen.querySelector('app-shop')).toBeNull();
    await page.answer('/stores/3/reviews', [review]);
    expect(page.text).toContain('Quick.'); // as on a closed lab's page
  });

  it('has no reviews section when there are none', async () => {
    const page = await visit('Admin');
    await page.answer('/stores/3/inventory', { ...pharmacy([]), reviewCount: 0 });
    page.http.expectNone('/api/stores/3/reviews');
    expect(page.all('h2')).not.toContain('What owners say');
  });

  it('is closed and reopened by an admin', async () => {
    const page = await visit('Admin');
    await page.answer('/stores/3/inventory', { ...pharmacy([]), openOrders: 1 });
    await page.press('Close');
    expect(page.all('dialog')[0]).toContain('1 order is still open and paid for.');
    await page.press('Close the pharmacy');
    const patch = page.http.expectOne((r) => r.method === 'PATCH');
    expect([patch.request.url, patch.request.body]).toEqual(['/api/stores/3', { isActive: false }]);
    patch.flush(null);
    await page.settle();
    await page.answer('/stores/3/inventory', {
      ...pharmacy([]),
      isActive: false,
      openOrders: 1,
    });
    expect(page.screen.querySelector('.notice a')?.getAttribute('href')).toBe(
      '/orders?search=Care%20Pharmacy',
    );
    await page.press('Reopen it');
    expect(page.http.expectOne((r) => r.method === 'PATCH').request.body).toEqual({
      isActive: true,
    });
  });

  it('is "Stock and prices" to its manager', async () => {
    const page = await visit('StoreManager', { storeId: 3 });
    await page.answer('/stores/3/inventory', pharmacy([amoxicillin]));
    expect(page.all('h1')).toEqual(['Stock and prices']);
    expect(page.all('.meta')).toEqual(['Care Pharmacy 9:00 AM to 10:00 PM']);
    expect(page.screen.querySelector('.back-link')).toBeNull();
    expect(page.screen.querySelector('app-stock-editor')).not.toBeNull();
    page.http.expectNone('/api/stores/3/reviews'); // these have a page of their own
  });

  it('is the pharmacy, with its stock, to an admin', async () => {
    const page = await visit('Admin');
    await page.answer('/stores/3/inventory', pharmacy([amoxicillin]));
    expect(page.all('h1')).toEqual(['Care Pharmacy']);
    expect(page.all('.back-link')).toEqual(['Pharmacies']);
    await page.answer('/staff', []);
    expect(page.text).toContain('Nobody can sign in for Care Pharmacy yet.');
    expect(page.all('.actions > *')).toEqual(['Close pharmacy', 'Edit']);
    expect(page.screen.querySelector('app-stock-editor')).not.toBeNull();
    expect(page.screen.querySelector('app-shop')).toBeNull();
    await page.answer('/stores/3/reviews', [review]);
    expect(page.all('h2').at(-1)).toBe('What owners say');
    expect(page.all('app-review-rows li').join()).toContain('Quick.');
    await page.press('Add a person');
    expect(page.url).toBe('/staff/new?role=StoreManager&at=3');
  });
});
