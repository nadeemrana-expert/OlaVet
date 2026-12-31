import { TestPage } from '../../../../testing';
import { LabFormComponent } from './lab-form.component';

const details = {
  labName: 'City Lab',
  specialization: 'Blood tests',
  labAddress: '1 Mall Road, Lahore',
  contactNumber: '+92 42 0000 0205',
  discount: 10,
};

describe('LabFormComponent', () => {
  async function fill(page: TestPage, values: Partial<Record<keyof typeof details, string>>) {
    for (const [id, value] of Object.entries(values)) {
      const input = page.screen.querySelector<HTMLInputElement>(`#${id}`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    await page.settle();
  }
  const add = () => TestPage.open(LabFormComponent, { role: 'Admin', at: '/labs/new' });

  it('adds a lab and opens it', async () => {
    const page = await add();
    await fill(page, { ...details, labName: ' City Lab ', discount: '10' });
    await page.press('Add the lab');
    const post = page.request('/labs');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual(details);
    post.flush({ labId: 9, labName: 'City Lab' });
    await page.settle();
    expect(page.url).toBe('/labs/9');
  });

  it('asks for what is missing, and leads to the first of it', async () => {
    const page = await add();
    await fill(page, { discount: '95' });
    await page.press('Add the lab');
    expect(page.all('.error')).toEqual([
      'Enter a name, up to 100 characters',
      'Enter what it is known for, like Blood tests',
      'Enter an address, up to 300 characters',
      'Enter a phone number, like +92 300 1234567',
      'Enter 0 to 90',
    ]);
    expect(document.activeElement?.id).toBe('labName');
    page.http.verify();
  });

  it('changes a lab, and says at the field that a number is taken', async () => {
    const page = await TestPage.open(LabFormComponent, {
      role: 'Admin',
      at: '/labs/7/edit',
      path: 'labs/:id/edit',
    });
    await page.answer('/labs/7', { labId: 7, ...details });
    expect(page.all('.back-link')).toEqual(['City Lab']);
    await fill(page, { discount: '15' });
    await page.press('Save');
    const put = page.request('/labs/7');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ ...details, discount: 15 });
    put.flush({ title: 'Conflict' }, { status: 409, statusText: 'Conflict' });
    await page.settle();
    expect(page.all('.error')).toEqual(['Another lab has this number already']);
  });
});
