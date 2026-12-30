import { LabAppointmentSummary, Pet, VetAppointment } from '../../../core/models';
import { TestPage, pageOf } from '../../../../testing';
import { OwnerHomeComponent } from './owner-home.component';

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const visit = {
  vetAppointmentId: 7,
  appointmentDateTime: inDays(3),
  appointmentType: 'Clinic',
  status: 'Pending',
  reason: 'Limping',
  petName: 'Bruno',
  petSpecies: 'Dog',
  vetName: 'Dr. Ayesha Khan',
  location: '14-B Main Boulevard',
} as VetAppointment;
const labVisit = {
  labAppointmentId: 3,
  appointmentDateTime: inDays(1),
  status: 'Confirmed',
  petName: 'Mano',
  petSpecies: 'Cat',
  labName: 'City Lab',
  tests: [{ testName: 'Urinalysis' }],
} as LabAppointmentSummary;
const pet = { petId: 1, name: 'Bruno', species: 'Dog', breed: 'Beagle' } as Pet;

describe('OwnerHomeComponent', () => {
  const open = () => TestPage.open(OwnerHomeComponent, { role: 'PetOwner' });
  async function answerAll(
    page: TestPage,
    visits: object[],
    labVisits: object[],
    pets: object[],
    inTheLab: object[] = [],
  ) {
    await page.answer('/appointments/vet', pageOf(visits), { when: 'upcoming' });
    await page.answer('/appointments/lab', pageOf(labVisits), { when: 'upcoming' });
    await page.answer('/pets', pageOf(pets));
    await page.answer('/appointments/lab', pageOf(inTheLab), {
      when: 'history',
      status: 'Confirmed',
    });
    await page.answer(
      '/orders',
      pageOf([
        {
          medicineOrderId: 5,
          status: 'Dispatched',
          items: [{ medicineName: 'Doxycycline', mg: 100, quantity: 1 }],
          store: { storeName: 'PetCare' },
        },
      ]),
      { open: 'true' },
    );
    await page.answer('/dashboard/stats', { role: 'PetOwner', walletBalance: 12500 });
    page.http.verify();
  }

  it('leads with whichever comes first, a vet or a lab, and lists what follows', async () => {
    const page = await open();
    expect(page.all('h1')).toEqual(['Next visit']);
    await answerAll(page, [visit], [labVisit], [pet]);
    expect(page.all('app-next-visit')[0]).toMatch(/^Tomorrow, .* Mano at City Lab Urinalysis/);
    expect(page.all('app-appointment-rows .row-title')).toEqual(['Bruno']);
  });

  it('moves on once the first visit is over', async () => {
    const page = await open();
    await answerAll(page, [visit], [{ ...labVisit, appointmentDateTime: inDays(-0.1) }], []);
    expect(page.all('app-next-visit')[0]).toContain('Bruno with Dr. Ayesha Khan');
    expect(page.all('app-appointment-rows')).toEqual([]);
  });

  it('says when each pet is seen next, and books for one without a visit', async () => {
    const page = await open();
    const seen = { ...pet, lastVisitAt: inDays(-1) };
    await answerAll(
      page,
      [],
      [],
      [
        { ...seen, nextVisitAt: inDays(1) },
        { ...seen, petId: 2 },
      ],
    );
    expect(page.all('.pets li')).toEqual([
      'Bruno Beagle Next visit Tomorrow Last visit Yesterday',
      'Bruno Beagle Next visit None booked Last visit Yesterday Book a visit for Bruno',
    ]);
    expect(page.screen.querySelector('.pets .btn-sm')!.getAttribute('href')).toBe(
      '/appointments/new?petId=2',
    );
  });

  it('points out a pet that has not been seen for a year', async () => {
    const page = await open();
    await answerAll(
      page,
      [],
      [],
      [
        { ...pet, lastVisitAt: inDays(-400) },
        { ...pet, petId: 2, lastVisitAt: inDays(-400), nextVisitAt: inDays(5) },
      ],
    );
    expect(page.screen.querySelectorAll('.due')).toHaveLength(1);
  });

  it('says which results a pet is still waiting for', async () => {
    const page = await open();
    const taken = { ...labVisit, petId: 1, appointmentDateTime: '2026-12-28T06:00:00Z' };
    await answerAll(page, [], [], [pet, { ...pet, petId: 2 }], [taken]);
    expect(page.all('.results')).toEqual(['Urinalysis, Mon 28 Dec: results not in yet']);
    expect(page.screen.querySelector('.results a')!.getAttribute('href')).toBe(
      '/appointments/lab/3',
    );
  });

  it('shows the medicine ordered and what is in the wallet', async () => {
    const page = await open();
    await answerAll(page, [], [], []);
    expect(page.text).toContain('Doxycycline 100 mg On its way PetCare');
    expect(page.text).toContain('Rs 12,500');
  });

  it('helps when nothing is booked', async () => {
    const page = await open();
    await answerAll(page, [], [], []);
    expect(page.text).toContain('Nothing booked');
    expect(page.screen.querySelector('a.btn[href="/vets"]')).not.toBeNull();
  });
});
