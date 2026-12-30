import { TestBed } from '@angular/core/testing';
import { AppointmentDetailComponent } from './appointment-detail.component';
import { AppointmentStatus, LabAppointment, VetAppointment } from '../../../core/models';
import { UnsavedChanges } from '../../../shared/unsaved-changes';
import { TestPage } from '../../../../testing';

const hours = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString();
const payment = {
  amount: 2500,
  paidAt: hours(-200),
  paymentMethod: 'Wallet',
  transactionId: 'VET-1',
};

const vetVisit = (status: AppointmentStatus, at: string, more: Partial<VetAppointment> = {}) =>
  ({
    vetAppointmentId: 7,
    appointmentDateTime: at,
    appointmentType: 'Clinic',
    status,
    reason: 'Limping',
    petId: 3,
    petName: 'Bruno',
    petSpecies: 'Dog',
    petOwnerId: 8,
    ownerName: 'Ann Owner',
    vetId: 2,
    vetName: 'Dr. Khan',
    location: '12 Mall Road',
    fee: 2500,
    createdDate: hours(-200),
    payment,
    ...more,
  }) as VetAppointment;

const test = (id: number, testName: string, testResult: string | null = null) => ({
  labAppointmentTestId: id,
  labTestId: id,
  testName,
  fee: 1000,
  testResult,
  resultDate: testResult && hours(-1),
});
const labVisit = (tests = [test(1, 'Blood count'), test(2, 'X-ray')]) =>
  ({
    labAppointmentId: 9,
    appointmentDateTime: hours(-2),
    status: 'Confirmed',
    petId: 3,
    petName: 'Bruno',
    petSpecies: 'Dog',
    petOwnerId: 8,
    ownerName: 'Ann Owner',
    labId: 4,
    labName: 'City Lab',
    tests,
    totalFee: 2000,
    payment,
  }) as LabAppointment;

/** What stands beside the visit itself. */
async function answerRest(page: TestPage): Promise<void> {
  for (const request of page.http.match((r) => r.method === 'GET')) {
    const { url } = request.request;
    if (/\/pets\/\d+$/.test(url)) request.flush({ petName: 'Bruno', species: 'Dog' });
    else if (/\/(vets|labs|petowners)\/\d+$/.test(url)) {
      request.flush({ contactNumber: '+92 42 111' });
    } else request.flush([]);
  }
  await page.settle();
}
async function openVisit(role: string, visit: VetAppointment): Promise<TestPage> {
  const page = await TestPage.open(AppointmentDetailComponent, {
    role,
    at: '/appointments/7',
    path: 'appointments/:id',
  });
  await page.answer('/appointments/vet/7', visit);
  await answerRest(page);
  return page;
}
async function openLab(role: string, visit = labVisit()): Promise<TestPage> {
  const page = await TestPage.open(AppointmentDetailComponent, {
    role,
    at: '/appointments/lab/9',
    path: 'appointments/lab/:id',
  });
  await page.answer('/appointments/lab/9', visit);
  await answerRest(page);
  return page;
}

const buttons = (page: TestPage) => page.all('.actions button');
const dialog = (page: TestPage) => page.screen.querySelector('app-visit-actions dialog')!;
const type = (field: HTMLTextAreaElement, text: string) => {
  field.value = text;
  field.dispatchEvent(new Event('input'));
};

describe('AppointmentDetailComponent', () => {
  it('tells an owner when, with whom, where and what it cost', async () => {
    const page = await openVisit('PetOwner', vetVisit('Confirmed', hours(48)));
    expect(page.all('h1')).toEqual(['Vet visit for Bruno']);
    for (const text of ['Dr. Khan', '+92 42 111', '12 Mall Road', 'Limping', 'Rs 2,500']) {
      expect(page.text).toContain(text);
    }
    expect(page.text).not.toContain('VET-1');
    expect(page.screen.querySelector('a[href="tel:+9242111"]')).not.toBeNull();
  });

  it('lets the vet confirm a request', async () => {
    const page = await openVisit('Vet', vetVisit('Pending', hours(48)));
    expect(buttons(page)).toEqual(['Decline', 'Confirm']);
    await page.press('Confirm');
    const patch = page.request('/appointments/vet/7/status');
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ status: 'Confirmed', notes: undefined });
    patch.flush(vetVisit('Confirmed', hours(48)));
    await page.settle();
    expect(buttons(page)).toEqual(['Cancel the visit']);
  });

  it('asks before declining, and sends the reason along', async () => {
    const page = await openVisit('Vet', vetVisit('Pending', hours(48)));
    await page.press('Decline');
    expect(page.text).toContain('Rs 2,500 goes back to the wallet of Ann Owner.');
    expect(page.text).toContain('Ann Owner will read this.');
    type(dialog(page).querySelector('textarea')!, ' I am away. ');
    await page.press('Decline', dialog(page));
    const patch = page.request('/appointments/vet/7/status');
    expect(patch.request.body).toEqual({ status: 'Rejected', notes: 'I am away.' });
    patch.flush(vetVisit('Rejected', hours(48), { notes: 'Declined: I am away.' }));
    await page.settle();
    expect(page.text).toContain('Why it was declined I am away.');
    expect(buttons(page)).toEqual([]);
  });

  it('keeps the reason when the request fails', async () => {
    const page = await openVisit('Vet', vetVisit('Pending', hours(48)));
    await page.press('Decline');
    type(dialog(page).querySelector('textarea')!, 'I am away.');
    await page.press('Decline', dialog(page));
    await page.fail('/appointments/vet/7/status');
    await page.press('Decline');
    expect(dialog(page).querySelector('textarea')!.value).toBe('I am away.');
  });

  it('closes a visit once it has begun, as done or as a no-show', async () => {
    const page = await openVisit('Vet', vetVisit('Confirmed', hours(-1)));
    expect(buttons(page)).toEqual(['Cancel the visit', 'No-show', 'Mark done']);
    expect(page.text).toContain('Add a record');
    await page.press('No-show');
    expect(page.text).toContain('The payment is kept');
    await page.press('Close as no-show');
    expect(page.request('/appointments/vet/7/status').request.body).toEqual({
      status: 'NoShow',
      notes: undefined,
    });
  });

  it('lets the owner cancel until it starts', async () => {
    const page = await openVisit('PetOwner', vetVisit('Confirmed', hours(48)));
    expect(buttons(page)).toEqual(['Cancel the visit']);
    await page.press('Cancel the visit');
    expect(page.text).toContain('The Rs 2,500 you paid goes back to your wallet.');
    await page.press('Cancel the visit', dialog(page));
    expect(page.request('/appointments/vet/7/status').request.body).toMatchObject({
      status: 'Cancelled',
    });
    TestBed.resetTestingModule();

    const begun = await openVisit('PetOwner', vetVisit('Confirmed', hours(-1)));
    expect(buttons(begun)).toEqual([]);
  });

  it('says what to do about a request nobody answered', async () => {
    const page = await openVisit('PetOwner', vetVisit('Pending', hours(-72)));
    expect(page.text).toContain('Dr. Khan never answered this request.');
  });

  it('offers the owner of a cancelled visit another time', async () => {
    const page = await openVisit('PetOwner', vetVisit('Cancelled', hours(48)));
    const link = page.screen.querySelector('.actions a')!;
    expect(link.getAttribute('href')).toBe('/appointments/new?petId=3&vetId=2');
  });

  it('shows the owner what the vet wrote that day, and asks how it was', async () => {
    const page = await TestPage.open(AppointmentDetailComponent, {
      role: 'PetOwner',
      at: '/appointments/7',
      path: 'appointments/:id',
    });
    const at = hours(-72);
    await page.answer('/appointments/vet/7', vetVisit('Completed', at));
    const record = { recordId: 1, vetId: 2, recordDate: at, diagnosis: 'Sprained paw' };
    const [records] = page.http.match((r) => /records/i.test(r.url));
    records.flush([record, { ...record, recordId: 2, vetId: 5, diagnosis: 'By somebody else' }]);
    await answerRest(page);
    expect(page.text).toContain('What Dr. Khan wrote');
    expect(page.text).toContain('Sprained paw');
    expect(page.text).not.toContain('By somebody else');
    expect(page.text).toContain('How was it?');
  });

  it('says so when there is no such visit', async () => {
    const page = await TestPage.open(AppointmentDetailComponent, {
      role: 'PetOwner',
      at: '/appointments/7',
      path: 'appointments/:id',
    });
    await page.fail('/appointments/vet/7', 404);
    expect(page.text).toContain('This visit could not be found');
  });

  describe('at the lab', () => {
    const save = (page: TestPage, n: number) =>
      page.press('Save', page.screen.querySelectorAll('app-lab-result')[n]);

    it('is done only when every test has a result, and says what is missing', async () => {
      const page = await openLab('LabTechnician');
      const done = () =>
        [...page.screen.querySelectorAll<HTMLButtonElement>('.actions button')].at(-1)!;
      expect(page.text).toContain('Still missing: Blood count, X-ray');
      expect(done().disabled).toBe(true);

      const [first, second] = page.screen.querySelectorAll<HTMLTextAreaElement>('textarea');
      type(first, 'All normal.');
      type(second, 'Half a sentence');
      await page.settle();
      expect(TestBed.inject(UnsavedChanges).mayLeave()).not.toBe(true);
      await save(page, 0);
      const put = page.request('/appointments/lab/9/tests/1/result');
      expect(put.request.body).toEqual({ testResult: 'All normal.' });
      put.flush(labVisit([test(1, 'Blood count', 'All normal.'), test(2, 'X-ray')]));
      await page.settle();
      expect(page.text).toContain('Still missing: X-ray');
      // What is being typed for the other test survives.
      expect(page.screen.querySelector('textarea')!.value).toBe('Half a sentence');

      await save(page, 1);
      page
        .request('/appointments/lab/9/tests/2/result')
        .flush(labVisit([test(1, 'Blood count', 'All normal.'), test(2, 'X-ray', 'No fracture.')]));
      await page.settle();
      expect(done().disabled).toBe(false);
      await page.press('Mark done');
      expect(page.request('/appointments/lab/9/status').request.body).toMatchObject({
        status: 'Completed',
      });
    });

    it('corrects a result, but never empties it', async () => {
      const page = await openLab('LabTechnician', labVisit([test(1, 'Blood count', 'Normal.')]));
      expect(page.screen.querySelector('app-lab-result textarea')).toBeNull();
      await page.press('Correct');
      const field = page.screen.querySelector('textarea')!;
      type(field, '');
      await page.settle();
      expect(page.text).toContain('A result can be corrected, but not taken away.');
      type(field, 'High.');
      await page.settle();
      await save(page, 0);
      await page.fail('/appointments/lab/9/tests/1/result');
      expect(page.screen.querySelector('textarea')!.value).toBe('High.');
    });

    it('shows the owner the results, with nothing to fill in', async () => {
      const page = await openLab(
        'PetOwner',
        labVisit([test(1, 'Blood count', 'Normal.'), test(2, 'X-ray')]),
      );
      expect(page.all('h1')).toEqual(['Lab tests for Bruno']);
      expect(page.text).toContain('Normal.');
      expect(page.text).toContain('No result yet');
      expect(page.screen.querySelector('textarea')).toBeNull();
      expect(buttons(page)).toEqual([]);
    });
  });
});
