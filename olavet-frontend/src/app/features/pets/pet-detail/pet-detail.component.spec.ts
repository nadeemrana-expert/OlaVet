import { MedicalRecord, PetWithOwner, VetAppointment } from '../../../core/models';
import { NotificationService } from '../../../core/services/notification.service';
import { TestPage, pageOf } from '../../../../testing';
import { PetDetailComponent } from './pet-detail.component';

const bruno = {
  petId: 1,
  name: 'Bruno',
  species: 'Dog',
  breed: 'German Shepherd',
  gender: 'Male',
  dateOfBirth: '2022-05-01',
  petWeight: 34.5,
  color: 'Black and tan',
  owner: {
    petOwnerId: 4,
    ownerName: 'Ann Owner',
    contactNumber: '+92 300 0000101',
    email: 'ann@example.test',
  },
} as PetWithOwner;
const visit = {
  vetAppointmentId: 7,
  petId: 1,
  petName: 'Bruno',
  appointmentDateTime: '2027-01-02T08:30:00Z', // 1:30 PM in the clinic
  appointmentType: 'Clinic',
  status: 'Confirmed',
  reason: 'Limping',
  vetName: 'Dr. Ayesha Khan',
  location: '14-B Main Boulevard',
} as VetAppointment;
const tests = {
  labAppointmentId: 3,
  petId: 1,
  petName: 'Bruno',
  appointmentDateTime: '2027-01-01T04:30:00Z',
  status: 'Pending',
  labName: 'City Lab',
  location: '31 Link Road',
  tests: [{ testName: 'Liver function' }],
};
const seen = {
  ...visit,
  vetAppointmentId: 5,
  appointmentDateTime: '2026-10-28T12:20:00Z',
  status: 'Completed',
  reason: 'Yearly vaccination',
};
const record = {
  recordId: 5,
  petId: 1,
  recordType: 'Report',
  recordDate: '2026-10-28T12:20:00Z',
  diagnosis: 'Healthy.',
  treatmentDescription: 'Boosters given.',
  vetId: 1,
  vetName: 'Dr. Ayesha Khan',
  canEdit: false,
} as MedicalRecord;

const owners = ['appointments.create', 'pets.update', 'records.create'];

describe('PetDetailComponent', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  async function open(
    role: string,
    permissions: string[],
    {
      at = '/pets/1',
      pet = bruno,
      records = [record],
      visits = [seen] as object[],
      lab = [] as object[],
    } = {},
  ) {
    const page = await TestPage.open(PetDetailComponent, {
      role,
      at,
      path: 'pets/:id',
      session: { permissions, vetId: role === 'Vet' ? 1 : undefined },
    });
    await page.answer('/pets/1/with-owner', pet);
    await page.answer('/medical-records/pet/1', records);
    const all = { petId: '1', pageSize: '100' };
    expect(await page.answer('/appointments/vet', pageOf(visits))).toEqual(all);
    expect(await page.answer('/appointments/lab', pageOf(lab))).toEqual(all);
    page.http.verify();
    return page;
  }
  it('reads from what comes next to what has been, at the vet and at the lab', async () => {
    const page = await open('PetOwner', owners, { visits: [seen, visit], lab: [tests] });
    expect(page.all('h1')).toEqual(['Bruno']);
    expect(page.all('.meta span')).toEqual([
      'Dog, German Shepherd',
      'Male',
      '4 years',
      '34.5 kg',
      'Black and tan',
    ]);
    expect(page.all('h2')).toEqual(['Next visit', 'After that', 'Medical records', 'Past visits']);
    expect(page.all('app-next-visit')[0]).toBe(
      'Fri 1 Jan, 9:30 AM Liver function, at City Lab 31 Link Road Not confirmed yet',
    );
    expect(page.all('.later .row-title')).toEqual(['Limping']);
    expect(page.all('app-record-rows li')).toEqual([
      'Wed 28 Oct Healthy. Boosters given. Report Dr. Ayesha Khan',
    ]);
    expect(page.all('.section:last-child li')[0]).toContain('Yearly vaccination');
    expect(page.text).not.toContain('Ann Owner'); // they know
  });

  it('says only what is known, and that nothing is booked', async () => {
    const pet = { petId: 1, name: 'Shadow', species: 'Cat' } as PetWithOwner;
    const page = await open('PetOwner', owners, { pet, records: [], visits: [] });
    expect(page.all('.meta')).toEqual(['Cat Edit']);
    expect(page.text).toContain('Nothing booked.');
    expect(page.text).toContain('No records yet. Vets write them after a visit');
    expect(page.all('h2')).toEqual(['Next visit', 'Medical records']);
    expect(page.screen.querySelector('.btn-primary')!.getAttribute('href')).toBe(
      '/appointments/new?petId=1',
    );
  });

  it('reminds of a check-up after a year without a visit', async () => {
    const pet = { ...bruno, lastVisitAt: '2025-06-01T09:00:00Z' };
    const page = await open('PetOwner', owners, { pet, visits: [] });
    expect(page.text).toContain('The last visit was on 1 Jun 2025: time for a check-up.');
  });

  it('gives a vet the owner to call, and "you" for their own visits', async () => {
    const page = await open('Vet', ['records.create'], { visits: [visit] });
    expect(page.all('.back-link')).toEqual(['Patients']);
    expect(page.all('app-next-visit')).toEqual(['Sat 2 Jan, 1:30 PM Limping, with you']);
    expect(page.all('.side')).toEqual([
      'Owner Ann Owner Phone +92 300 0000101 Email ann@example.test',
    ]);
    const links = [...page.screen.querySelectorAll('.side a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/pet-owners/4', 'tel:+923000000101', 'mailto:ann@example.test']);
    expect(page.text).not.toContain('Book');
    expect(page.text).not.toContain('Edit');
  });

  it('tells a vet when a colleague sees the pet next', async () => {
    const pet = { ...bruno, nextVisitAt: '2027-01-03T09:00:00Z' };
    const page = await open('Vet', ['records.create'], { pet });
    expect(page.text).toContain('Nothing booked with you. Another vet sees Bruno next, Sun 3 Jan.');
  });

  it('shows the latest of a long past, and all of it when asked', async () => {
    const records = [1, 2, 3, 4, 5, 6, 7].map((recordId) => ({ ...record, recordId }));
    const visits = [1, 2, 3, 4, 5, 6].map((id) => ({ ...seen, vetAppointmentId: id }));
    const page = await open('PetOwner', owners, { records, visits });
    expect(page.all('app-record-rows li')).toHaveLength(5);
    expect(page.all('app-appointment-rows li')).toHaveLength(5);
    await page.press('Show all 7 records');
    await page.press('Show all 6 visits');
    expect(page.all('app-record-rows li')).toHaveLength(7);
    expect(page.all('app-appointment-rows li')).toHaveLength(6);
    expect(page.text).not.toContain('Show all');
  });

  it('writes a record in place, from a link to it or a press', async () => {
    const page = await open('Vet', ['records.create'], { at: '/pets/1?record=new' });
    expect(page.all('app-record-form')).toHaveLength(1);
    expect(page.text).not.toContain('Add a record');
    await page.press('Cancel');
    expect(page.all('app-record-form')).toEqual([]);
    expect(page.url).toBe('/pets/1');

    await page.press('Add a record');
    expect(page.url).toBe('/pets/1?record=new');
    const diagnosis = page.screen.querySelector<HTMLTextAreaElement>('#diagnosis')!;
    diagnosis.value = 'Ear mites';
    diagnosis.dispatchEvent(new Event('input'));
    await page.settle();
    await page.press('Save the record');
    const saved = page.request('/medical-records');
    expect(saved.request.body).toMatchObject({ petId: 1, diagnosis: 'Ear mites' });
    saved.flush({ ...record, recordId: 6 });
    await page.settle();
    await page.answer('/medical-records/pet/1', [
      { ...record, recordId: 6, diagnosis: 'Ear mites' },
      record,
    ]);
    expect(page.url).toBe('/pets/1');
    expect(page.all('app-record-rows .row-title')).toEqual(['Ear mites', 'Healthy.']);
  });

  it('corrects a record where it stands', async () => {
    const own = { ...record, vetId: null, vetName: null, canEdit: true };
    const page = await open('PetOwner', owners, { records: [own, record] });
    await page.press('Edit', page.screen.querySelector('app-record-rows')!);
    expect(page.url).toBe('/pets/1?record=5');
    const [first] = page.screen.querySelectorAll('app-record-rows li');
    expect(first.querySelector<HTMLTextAreaElement>('#diagnosis')!.value).toBe('Healthy.');
    // While someone writes, saving is the main thing here.
    expect(page.all('.btn-primary')).toEqual(['Save the record']);
  });

  it('keeps a pet that still has visits booked', async () => {
    const said = vi.spyOn(NotificationService.prototype, 'error');
    const page = await open('Admin', ['pets.delete'], { visits: [visit], lab: [tests] });
    await page.press('Remove');
    expect(said).toHaveBeenCalledWith('Bruno still has 2 visits booked', 'Cancel them first.');
    expect(page.all('dialog h2')).toEqual([]);
  });

  it('removes a pet for an admin, who hears first what that means', async () => {
    const said = vi.spyOn(NotificationService.prototype, 'success');
    const page = await open('Admin', ['pets.delete']);
    await page.press('Remove');
    expect(page.all('dialog')[0]).toContain('Nobody can open its page');
    page.http.expectNone('/api/pets/1');
    await page.press('Remove Bruno');
    const request = page.request('/pets/1');
    expect(request.request.method).toBe('DELETE');
    request.flush(null);
    await page.settle();
    expect(said).toHaveBeenCalledWith('Pet removed', 'Bruno');
    expect(page.url).toBe('/pets');
  });

  it('offers nothing to change without the permission', async () => {
    const page = await open('PetOwner', []);
    expect(page.all('button')).toEqual([]);
    expect(page.all('.page-header a')).toEqual([]);
  });

  it('answers for a pet that is not there, or not theirs to see', async () => {
    const page = await TestPage.open(PetDetailComponent, {
      role: 'PetOwner',
      at: '/pets/1',
      path: 'pets/:id',
    });
    await page.fail('/pets/1/with-owner', 404);
    expect(page.text).toContain('This pet could not be found');
    expect(page.text).not.toContain('Try again');
  });

  it('shows the rest when one part of it fails, and tries that again', async () => {
    const page = await TestPage.open(PetDetailComponent, {
      role: 'PetOwner',
      at: '/pets/1',
      path: 'pets/:id',
    });
    await page.answer('/pets/1/with-owner', bruno);
    await page.fail('/medical-records/pet/1');
    await page.answer('/appointments/vet', pageOf([visit]));
    await page.answer('/appointments/lab', pageOf([]));
    expect(page.all('app-next-visit')).toHaveLength(1);
    expect(page.text).toContain('The medical records could not be loaded');
    await page.press('Try again');
    await page.answer('/medical-records/pet/1', [record]);
    expect(page.text).toContain('Healthy.');
  });
});
