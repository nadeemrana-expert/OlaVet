import { MedicalRecord, Pet } from '../../core/models';
import { TestPage, pageOf } from '../../../testing';
import { MedicalRecordsComponent } from './medical-records.component';

const pet = (petId: number, name: string) =>
  ({ petId, name, species: 'Dog', breed: 'Beagle', ownerName: 'Ann Owner' }) as Pet;
const record = {
  recordId: 5,
  petId: 1,
  recordType: 'Report',
  recordDate: '2026-10-28T12:20:00Z',
  diagnosis: 'Healthy.',
  vetId: 3,
  vetName: 'Dr. Sana Malik',
} as MedicalRecord;

describe('MedicalRecordsComponent', () => {
  const open = (role: string, at = '/medical-records') =>
    TestPage.open(MedicalRecordsComponent, {
      role,
      at,
      session: { permissions: ['records.create'], vetId: role === 'Vet' ? 3 : undefined },
    });

  it("starts with an owner's first pet, and puts another one in the address", async () => {
    const page = await open('PetOwner');
    await page.answer('/pets', pageOf([pet(1, 'Bruno'), pet(2, 'Mano')]));
    await page.answer('/medical-records/pet/1', [record]);
    expect(page.all('.tabs a')).toEqual(['Bruno', 'Mano']);
    expect(page.all('.tabs [aria-current=page]')).toEqual(['Bruno']);
    expect(page.all('h2')).toEqual(["Bruno's records"]);
    expect(page.all('app-record-rows .row-title')).toEqual(['Healthy.']);
    expect(page.screen.querySelector('.btn-primary')!.getAttribute('href')).toBe(
      '/pets/1?record=new',
    );

    await page.press('Mano');
    expect(page.url).toBe('/medical-records?petId=2');
    await page.answer('/medical-records/pet/2', []);
    expect(page.text).toContain('No records yet.');
    page.http.verify(); // the pets are not asked for again
  });

  it('needs no tabs for one pet, and names it instead', async () => {
    const page = await open('PetOwner');
    await page.answer('/pets', pageOf([pet(1, 'Bruno')]));
    await page.answer('/medical-records/pet/1', [record]);
    expect(page.all('.tabs')).toEqual([]);
    expect(page.all('.whose')).toEqual(['Bruno Beagle Add a record']);
  });

  it('invites an owner without pets to add one', async () => {
    const page = await open('PetOwner');
    await page.answer('/pets', pageOf([]));
    expect(page.text).toBe(
      'Medical records No pets yet Add your first one, and its medical records are kept here. Add a pet',
    );
  });

  it('lets a vet choose one of the latest patients, or look for another', async () => {
    const page = await open('Vet');
    await page.answer('/appointments/vet/schedule', [
      {
        vetAppointmentId: 7,
        petId: 1,
        petName: 'Bruno',
        appointmentDateTime: new Date().toISOString(),
        status: 'Confirmed',
      },
    ]);
    await page.answer('/appointments/vet', pageOf([]));
    expect(page.all('label')).toEqual(['Whose records?']);

    await page.press('Bruno');
    expect(page.url).toBe('/medical-records?petId=1');
    await page.answer('/pets/1', pet(1, 'Bruno'));
    await page.answer('/medical-records/pet/1', [record]);
    expect(page.all('label')).toEqual(['Another patient']);
    expect(page.all('.whose')).toEqual(['Bruno Dog, Beagle Ann Owner Add a record']);
    expect(page.all('app-recent-patients')).toEqual([]);
  });

  it('gives an admin the search, and the field is free again after a choice', async () => {
    const page = await open('Admin');
    page.http.verify(); // nothing is asked for before someone comes to the field
    const field = page.screen.querySelector<HTMLInputElement>('#patient')!;
    field.dispatchEvent(new Event('focus'));
    await page.settle();
    await page.answer('/pets', pageOf([pet(1, 'Bruno'), pet(2, 'Mano')]));
    page.screen.querySelectorAll<HTMLElement>('[role=option]')[1].click();
    await page.settle();
    expect(page.url).toBe('/medical-records?petId=2');
    await page.answer('/pets/2', pet(2, 'Mano'));
    await page.answer('/medical-records/pet/2', [record]);
    expect(page.text).toContain('Healthy.');
    expect(field.value).toBe('');
    expect(page.all('label')).toEqual(['Another pet']);
  });

  it("says so when the pet isn't one whose records the reader may see", async () => {
    const page = await open('Vet', '/medical-records?petId=9');
    await page.fail('/pets/9', 404);
    await page.fail('/medical-records/pet/9', 404);
    expect(page.text).toContain('These records could not be found');
    expect(page.text).not.toContain('Add a record');
  });
});
