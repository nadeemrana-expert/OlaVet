import { TestPage } from '../../../../testing';
import { StoreFormComponent } from './store-form.component';

const details = {
  storeName: 'Care Pharmacy',
  storeAddress: '1 Mall Road, Lahore',
  contactNumber: '+92 42 0000 0305',
  openingTime: '18:00',
  closingTime: '02:00',
};

describe('StoreFormComponent', () => {
  async function fill(page: TestPage, values: Partial<typeof details>) {
    for (const [id, value] of Object.entries(values)) {
      const input = page.screen.querySelector<HTMLInputElement>(`#${id}`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    await page.settle();
  }
  const add = () => TestPage.open(StoreFormComponent, { role: 'Admin', at: '/stores/new' });

  it('adds a pharmacy, also one that closes after midnight, and opens it', async () => {
    const page = await add();
    await fill(page, details);
    await page.press('Add the pharmacy');
    const post = page.request('/stores');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual(details);
    post.flush({ storeId: 5, storeName: 'Care Pharmacy' });
    await page.settle();
    expect(page.url).toBe('/stores/5');
  });

  it('refuses hours that end when they begin', async () => {
    const page = await add();
    await fill(page, { ...details, closingTime: '18:00' });
    await page.press('Add the pharmacy');
    expect(page.all('.error')).toEqual(["It can't close at the time it opens"]);
    page.http.verify();
  });

  it('changes a pharmacy, and says at the field that a number is taken', async () => {
    const page = await TestPage.open(StoreFormComponent, {
      role: 'Admin',
      at: '/stores/3/edit',
      path: 'stores/:id/edit',
    });
    await page.answer('/stores/3', { storeId: 3, ...details });
    await page.press('Save');
    const put = page.request('/stores/3');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual(details);
    put.flush({ title: 'Conflict' }, { status: 409, statusText: 'Conflict' });
    await page.settle();
    expect(page.all('.error')).toEqual(['Another pharmacy has this number already']);
  });
});
