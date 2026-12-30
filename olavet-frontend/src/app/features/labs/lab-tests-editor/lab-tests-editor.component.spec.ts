import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestPage, textOf } from '../../../../testing';
import { LabTestSetting } from '../../../core/models';
import { LabTestsEditorComponent } from './lab-tests-editor.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LabTestsEditorComponent],
  template: `<app-lab-tests-editor [labId]="7" [discount]="10" />`,
})
class PageComponent {}

const test = (
  labTestId: number,
  labTestName: string,
  rest: Partial<LabTestSetting> = {},
): LabTestSetting => ({
  labTestId,
  labTestName,
  isOffered: true,
  listPrice: 1000,
  price: 900,
  ...rest,
});

async function open(): Promise<TestPage> {
  const page = await TestPage.open(PageComponent, { role: 'LabTechnician' });
  await page.answer('/labs/7/test-settings', [
    test(1, 'CBC'),
    test(2, 'Chest X-ray', { isOffered: false, listPrice: 5000 }),
    test(3, 'Urinalysis', { fee: 1500 }),
  ]);
  return page;
}

const field = (page: TestPage, label: string) =>
  page.screen.querySelector<HTMLInputElement>(`[aria-label="${label}"]`)!;

async function type(page: TestPage, label: string, value: string): Promise<void> {
  const input = field(page, label);
  input.value = value;
  input.dispatchEvent(new Event('input'));
  await page.settle();
}
async function tick(page: TestPage, name: string): Promise<void> {
  const label = [...page.screen.querySelectorAll('label')].find((l) => textOf(l).includes(name));
  label!.querySelector('input')!.click();
  await page.settle();
}

describe('LabTestsEditorComponent', () => {
  it('starts with what the lab offers, and what owners pay for it', async () => {
    const page = await open();

    expect(page.all('table')).toEqual([
      expect.stringMatching(/^Offered .*CBC.*Rs 900.*Urinalysis.*catalogue Rs 1,000.*Rs 1,350$/),
      expect.stringMatching(/^Not offered .*Chest X-ray 5,000$/),
    ]);
    expect(field(page, 'Fee for CBC (Rs)').placeholder).toBe('1,000');
    expect(page.screen.querySelector('.save-bar')).toBeNull();
  });

  it('keeps changes as drafts until they are saved, one request each', async () => {
    const page = await open();
    await type(page, 'Fee for CBC (Rs)', '1,200');
    await tick(page, 'Chest X-ray');
    expect(page.text).toContain('Rs 1,080');
    expect(page.text).toContain('Rs 4,500');
    expect(page.text).toContain('2 changes');

    await page.press('Save');
    const cbc = page.request('/labs/7/test-settings/1');
    const xray = page.request('/labs/7/test-settings/2');
    expect(cbc.request.body).toEqual({ isOffered: true, fee: 1200 });
    expect(xray.request.body).toEqual({ isOffered: true, fee: null });
    cbc.flush(test(1, 'CBC', { fee: 1200, price: 1080 }));
    xray.flush(test(2, 'Chest X-ray', { listPrice: 5000, price: 4500 }));
    await page.settle();

    expect(page.screen.querySelector('.save-bar')).toBeNull();
    expect(page.all('table')).toHaveLength(1);
  });

  it('knows that the catalogue fee, typed in, changes nothing', async () => {
    const page = await open();
    await type(page, 'Fee for CBC (Rs)', '1000');
    expect(page.screen.querySelector('.save-bar')).toBeNull();
  });

  it('leaves a fee alone when the test is only taken off the list', async () => {
    const page = await open();
    await type(page, 'Fee for Urinalysis (Rs)', '0');
    await tick(page, 'Urinalysis');
    await page.press('Save');
    const { request } = page.request('/labs/7/test-settings/3');
    expect(request.body).toEqual({ isOffered: false, fee: 1500 });
  });

  it('does not send a fee of zero, and says why, but saves the rest', async () => {
    const page = await open();
    await type(page, 'Fee for CBC (Rs)', '0');
    await type(page, 'Fee for Urinalysis (Rs)', '');
    expect(page.text).toContain('Enter 1 to 1,000,000, or nothing');
    expect(page.text).toContain('2 changes, 1 to check');

    await page.press('Save');
    await page.answer('/labs/7/test-settings/3', test(3, 'Urinalysis'));
    page.http.expectNone('/api/labs/7/test-settings/1');
    expect(page.text).toContain('Check 1 change');
    expect(document.activeElement).toBe(field(page, 'Fee for CBC (Rs)'));
  });

  it('keeps what the API refused, with its reason', async () => {
    const page = await open();
    await type(page, 'Fee for CBC (Rs)', '1200');
    await page.press('Save');
    page
      .request('/labs/7/test-settings/1')
      .flush({ detail: 'The catalogue has changed.' }, { status: 400, statusText: 'Bad Request' });
    await page.settle();
    expect(page.all('.error')).toEqual(['The catalogue has changed.']);
    expect(field(page, 'Fee for CBC (Rs)').value).toBe('1200');

    await page.press('Discard');
    expect(page.all('.error')).toEqual([]);
    expect(field(page, 'Fee for CBC (Rs)').value).toBe('');
  });
});
