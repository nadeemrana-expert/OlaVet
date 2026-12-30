import { TestPage } from '../../../../testing';
import { MedicineFormComponent } from './medicine-form.component';

const MEDICINE = {
  medicineId: 7,
  medicineName: 'Amoxi',
  mg: 50,
  price: 200,
  medicineTypeId: 1,
  medicineType: 'Tablet',
  manufacturer: null,
  description: null,
  requiresPrescription: true,
  isActive: true,
};

describe('MedicineFormComponent', () => {
  async function open(medicine?: object) {
    const page = await TestPage.open(MedicineFormComponent, {
      role: 'Admin',
      at: medicine ? '/catalogue/medicines/7?search=amo' : '/catalogue/medicines/new',
      path: medicine ? 'catalogue/medicines/:id' : undefined,
    });
    await page.answer('/catalogue/medicine-types', [{ medicineTypeId: 1, typeName: 'Tablet' }]);
    if (medicine) await page.answer('/catalogue/medicines/7', medicine);
    const type = async (id: string, value: string) => {
      const input = page.screen.querySelector<HTMLInputElement>('#' + id)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await page.settle();
    };
    return { page, type };
  }

  it('asks for a name and a price before adding anything', async () => {
    const { page } = await open();
    await page.press('Add the medicine');
    expect(page.all('.error')).toEqual([
      'Enter a name, up to 150 characters',
      'Enter a price, up to 1,000,000',
    ]);
    expect(page.text).not.toContain('Retire'); // only an existing one can be retired
    page.http.verify();
  });

  it('saves what was changed, and goes back to the same list', async () => {
    const { page, type } = await open(MEDICINE);
    expect(page.all('h1')).toEqual(['Amoxi 50 mg']);
    await type('price', '250');
    await page.press('Save');
    const request = page.request('/catalogue/medicines/7');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      medicineName: 'Amoxi',
      mg: 50,
      price: 250,
      medicineTypeId: 1,
      manufacturer: null,
      description: null,
      requiresPrescription: true,
      isActive: true,
    });
    request.flush({ ...MEDICINE, price: 250 });
    await page.settle();
    expect(page.url).toBe('/catalogue/medicines?search=amo');
  });

  it('retires a medicine after asking, with everything else unchanged, and restores it', async () => {
    const { page, type } = await open(MEDICINE);
    await type('price', '250'); // not saved: not sent either
    await page.press('Retire this medicine');
    expect(page.all('dialog h2')).toEqual(['Retire Amoxi 50 mg?']);
    page.http.verify();

    await page.press('Retire it');
    const retire = page.request('/catalogue/medicines/7');
    expect(retire.request.body).toEqual({ ...MEDICINE, isActive: false });
    retire.flush({ ...MEDICINE, isActive: false });
    await page.settle();
    expect(page.all('.notice')).toEqual(["Retired: pharmacies can't sell it. Restore it"]);
    expect(page.screen.querySelector<HTMLInputElement>('#price')!.value).toBe('250');

    await page.press('Restore it');
    expect(page.request('/catalogue/medicines/7').request.body).toMatchObject({ isActive: true });
  });
});
