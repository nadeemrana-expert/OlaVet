import { VetAppointment } from '../../../core/models';
import { TestPage, pageOf } from '../../../../testing';
import { RecentPatientsComponent } from './recent-patients.component';

const visit = (petId: number, more: Partial<VetAppointment> = {}) =>
  ({
    vetAppointmentId: petId,
    petId,
    petName: `Pet ${petId}`,
    petSpecies: 'Dog',
    ownerName: 'Ann Owner',
    appointmentDateTime: '2026-12-30T08:30:00Z',
    status: 'Confirmed',
    reason: 'Limping',
    ...more,
  }) as VetAppointment;
const before = (petId: number, more: Partial<VetAppointment> = {}) =>
  visit(petId, { appointmentDateTime: '2026-12-29T05:00:00Z', status: 'Completed', ...more });

describe('RecentPatientsComponent', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  async function open(today: VetAppointment[], earlier: VetAppointment[]) {
    const page = await TestPage.open(RecentPatientsComponent, {
      role: 'Vet',
      session: { vetId: 3 },
    });
    expect(await page.answer('/appointments/vet/schedule', today)).toEqual({
      vetId: '3',
      date: '2026-12-30',
    });
    expect(await page.answer('/appointments/vet', pageOf(earlier))).toMatchObject({
      when: 'history',
    });
    return page;
  }

  it("lists today's patients and those of the days before, each once", async () => {
    const page = await open([visit(1), visit(2)], [before(3), before(1), before(3)]);
    expect(page.all('section')).toEqual([
      "Today's patients Pet 1 Ann Owner Limping 1:30 PM Pet 2 Ann Owner Limping 1:30 PM",
      'Earlier patients Pet 3 Ann Owner Limping Yesterday',
    ]);
    expect(page.screen.querySelector('a')!.getAttribute('href')).toBe('/medical-records?petId=1');
  });

  it('leaves out whoever did not come', async () => {
    const page = await open(
      [visit(1, { status: 'Cancelled' })],
      [before(2, { status: 'NoShow' }), before(3)],
    );
    expect(page.all('.row-title a')).toEqual(['Pet 3']);
    expect(page.all('h2')).toEqual(['Earlier patients']);
  });

  it('says who will be here to a vet without patients', async () => {
    const page = await open([], []);
    expect(page.text).toBe('Your patients appear here once visits with you are booked.');
  });
});
