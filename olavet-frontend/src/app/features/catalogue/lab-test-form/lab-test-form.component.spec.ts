import { TestPage } from '../../../../testing';
import { LabTestFormComponent } from './lab-test-form.component';

const TEST = {
  labTestId: 4,
  labTestName: 'Urinalysis',
  labTestType: 'Biochemistry',
  testFee: 1500,
  turnaroundTimeHours: 12,
  labTestDescription: null,
  isActive: true,
};

describe('LabTestFormComponent', () => {
  it('adds a test with what is known of it', async () => {
    const page = await TestPage.open(LabTestFormComponent, {
      role: 'Admin',
      at: '/catalogue/lab-tests/new',
    });
    await page.press('Add the lab test');
    expect(page.all('.error')).toEqual([
      'Enter a name, up to 150 characters',
      'Enter a fee, up to 1,000,000',
    ]);
    for (const [id, value] of [
      ['labTestName', ' Urinalysis '],
      ['testFee', '1500'],
    ]) {
      const input = page.screen.querySelector<HTMLInputElement>('#' + id)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    await page.press('Add the lab test');
    const request = page.request('/catalogue/lab-tests');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      labTestName: 'Urinalysis',
      labTestType: null,
      testFee: 1500,
      turnaroundTimeHours: null,
      labTestDescription: null,
      isActive: true,
    });
  });

  it('retires one after asking', async () => {
    const page = await TestPage.open(LabTestFormComponent, {
      role: 'Admin',
      at: '/catalogue/lab-tests/4',
      path: 'catalogue/lab-tests/:id',
    });
    await page.answer('/catalogue/lab-tests/4', TEST);
    await page.press('Retire this test');
    await page.press('Retire it');
    const request = page.request('/catalogue/lab-tests/4');
    expect(request.request.body).toEqual({ ...TEST, isActive: false });
    request.flush({ ...TEST, isActive: false });
    await page.settle();
    expect(page.all('.notice')).toEqual(["Retired: labs can't offer it. Restore it"]);
  });
});
