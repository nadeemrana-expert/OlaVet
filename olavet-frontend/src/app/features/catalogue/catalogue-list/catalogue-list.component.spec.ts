import { TestPage, pageOf } from '../../../../testing';
import { CatalogueListComponent } from './catalogue-list.component';

const MEDICINE = {
  medicineId: 1,
  medicineName: 'Amoxicillin',
  mg: 250,
  medicineType: 'Capsule',
  manufacturer: 'Ravi Pharma',
  price: 320,
  requiresPrescription: true,
  isActive: true,
};

describe('CatalogueListComponent', () => {
  const open = (at: string) => TestPage.open(CatalogueListComponent, { role: 'Admin', at });

  it('hides retired medicines until asked, then marks them', async () => {
    const page = await open('/catalogue/medicines');
    const query = await page.answer('/catalogue/medicines', pageOf([MEDICINE]));
    expect(query).not.toHaveProperty('includeRetired');
    expect(page.all('tbody tr')).toEqual(['Amoxicillin 250 mg Capsule Ravi Pharma Needed Rs 320']);

    page.screen.querySelector<HTMLInputElement>('.toolbar input[type=checkbox]')!.click();
    await page.settle();
    const retired = { ...MEDICINE, isActive: false, requiresPrescription: false };
    await page.answer('/catalogue/medicines', pageOf([retired]), { includeRetired: 'true' });
    expect(page.url).toBe('/catalogue/medicines?retired=yes');
    expect(page.all('tbody tr')[0]).toContain('Amoxicillin 250 mg Retired');
    expect(page.all('tbody tr')[0]).not.toContain('Needed');
  });

  it('lists lab tests with their fee on the other tab', async () => {
    const page = await open('/catalogue/lab-tests');
    const test = { labTestId: 1, labTestName: 'Complete blood count', labTestType: 'Haematology' };
    const more = { testFee: 1500, turnaroundTimeHours: 24, isActive: true };
    await page.answer('/catalogue/lab-tests', pageOf([{ ...test, ...more }]));
    expect(page.all('tbody tr')).toEqual(['Complete blood count Haematology 24 hours Rs 1,500']);
  });

  it('looks for the term in the address, and keeps it for the way back', async () => {
    const page = await open('/catalogue/medicines?search=amox');
    expect(await page.answer('/catalogue/medicines', pageOf([MEDICINE]))).toMatchObject({
      search: 'amox',
    });
    expect(page.screen.querySelector('.row-title a')!.getAttribute('href')).toBe(
      '/catalogue/medicines/1?search=amox',
    );
  });

  it('says so when nothing is found', async () => {
    const page = await open('/catalogue/medicines?search=zz');
    await page.answer('/catalogue/medicines', pageOf([]));
    expect(page.text).toContain('Nothing here has “zz” in its name or maker');
    expect(page.text).toContain('Clear the search');
  });
});
