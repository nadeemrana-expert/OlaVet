import { TestPage } from '../../../../testing';
import { VetFormComponent } from './vet-form.component';

const details = {
  vetName: 'Dr. Zainab Iqbal',
  specialization: 'Cardiology',
  yearsOfExperience: 16,
  licenseNumber: 'PVMC-006',
  clinicLocation: '40 Aibak Block, Lahore',
  fee: 3800,
  contactNumber: '+92 42 0000 0106',
  email: 'zainab@example.test',
};

describe('VetFormComponent', () => {
  let page: TestPage;

  async function add() {
    page = await TestPage.open(VetFormComponent, { role: 'Admin', at: '/vets/new' });
    await page.answer('/vets/specializations', ['Cardiology', 'Surgery']);
  }
  async function edit(vet: Partial<Record<keyof typeof details, unknown>> = {}) {
    page = await TestPage.open(VetFormComponent, {
      role: 'Admin',
      at: '/vets/6/edit',
      path: 'vets/:id/edit',
    });
    await page.answer('/vets/specializations', []);
    await page.answer('/vets/6', { vetId: 6, ...details, ...vet });
  }
  async function fill(values: Partial<Record<keyof typeof details, string>>) {
    for (const [id, value] of Object.entries(values)) {
      const input = page.screen.querySelector<HTMLInputElement>(`#${id}`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    await page.settle();
  }

  it('adds a vet, and goes on to their weekly hours', async () => {
    await add();
    const suggested = [...page.screen.querySelectorAll('datalist option')];
    expect(suggested.map((o) => o.getAttribute('value'))).toEqual(['Cardiology', 'Surgery']);

    await fill({
      vetName: ' Dr. Rabia Anwar ',
      specialization: 'Exotic pets',
      clinicLocation: '12 Main Boulevard, Lahore',
      fee: '2800',
      contactNumber: '0300 1234567',
    });
    await page.press('Add the vet');
    const post = page.request('/vets');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({
      vetName: 'Dr. Rabia Anwar',
      specialization: 'Exotic pets',
      clinicLocation: '12 Main Boulevard, Lahore',
      fee: 2800,
      contactNumber: '0300 1234567',
    });
    post.flush({ vetId: 14, vetName: 'Dr. Rabia Anwar' });
    await page.settle();
    expect(page.url).toBe('/vets/14/hours');
  });

  it('asks for what the API needs, and leads to the first field to correct', async () => {
    await add();
    await page.press('Add the vet');

    expect(page.all('.error')).toEqual([
      'Enter a name, up to 100 characters',
      'Enter a specialization, like Surgery',
      'Enter an address, up to 300 characters',
      'Enter a fee above 0, up to 100,000',
      'Enter a phone number, like +92 300 1234567',
    ]);
    expect(document.activeElement?.id).toBe('vetName');
    page.http.verify();
  });

  it("keeps to the API's limits", async () => {
    await edit();
    await fill({
      fee: '100001',
      yearsOfExperience: '4.5',
      email: 'zainab@',
      contactNumber: 'none',
    });
    await page.press('Save');

    expect(page.all('.error')).toEqual([
      'Enter 0 to 60, or nothing',
      'Enter a fee above 0, up to 100,000',
      'Enter a phone number, like +92 300 1234567',
      'Enter an email address, like name@example.com',
    ]);
    page.http.verify();
  });

  it("changes a vet's details, sends all of them back, and returns to the vet", async () => {
    await edit();
    expect(page.all('.back-link')).toEqual(['Dr. Zainab Iqbal']);
    expect(page.text).toContain('Visits already booked keep the fee they had.');

    await fill({ fee: '4000', yearsOfExperience: '' });
    await page.press('Save');
    const put = page.request('/vets/6');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ ...details, fee: 4000, yearsOfExperience: undefined });
    put.flush({ vetId: 6, ...details });
    await page.settle();
    expect(page.url).toBe('/vets/6');
  });

  it('takes a vet about whom little is known', async () => {
    await edit({ email: null, licenseNumber: null, yearsOfExperience: null });
    await page.press('Save');

    expect(page.request('/vets/6').request.body).toEqual({
      ...details,
      email: undefined,
      licenseNumber: undefined,
      yearsOfExperience: undefined,
    });
  });

  it('says that the phone number is taken, until it is changed', async () => {
    await edit();
    await page.press('Save');
    page.request('/vets/6').flush({ title: 'Duplicate' }, { status: 409, statusText: 'Conflict' });
    await page.settle();
    expect(page.all('.error')).toEqual(['Another vet has this number already']);

    await fill({ contactNumber: '+92 42 0000 0107' });
    expect(page.all('.error')).toEqual([]);
  });
});
