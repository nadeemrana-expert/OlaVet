import { AppointmentStatus, LabAppointmentSummary } from '../../../core/models';
import { TestPage, pageOf, textOf } from '../../../../testing';
import { LabHomeComponent } from './lab-home.component';

let id = 0;
const labVisit = (
  at: string,
  status: AppointmentStatus,
  petName: string,
  results: string[] = [''],
) =>
  ({
    labAppointmentId: ++id,
    appointmentDateTime: at,
    status,
    notes: 'Nervous around dogs',
    petId: 3,
    petName,
    petSpecies: 'Cat',
    ownerName: 'Ann Owner',
    labName: 'City Lab',
    tests: results.map((testResult) => ({ testName: 'Urinalysis', testResult })),
  }) as LabAppointmentSummary;

describe('LabHomeComponent', () => {
  // 10:00 AM in the clinic, Wednesday
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  it('asks for the results of visits that took place, the longest waiting first', async () => {
    const page = await TestPage.open(LabHomeComponent, { role: 'LabTechnician' });
    const list = (items: LabAppointmentSummary[], when: string, status: string) =>
      page.answer('/appointments/lab', pageOf(items), { when, status });
    await list([], 'upcoming', 'Pending');
    await list(
      [
        labVisit('2026-12-30T04:00:00Z', 'Confirmed', 'Coco', ['Clear', '', '']),
        labVisit('2026-12-30T08:00:00Z', 'Confirmed', 'Misty'),
        labVisit('2026-12-31T08:00:00Z', 'Confirmed', 'Simba'),
      ],
      'upcoming',
      'Confirmed',
    );
    await list(
      [
        labVisit('2026-12-29T04:00:00Z', 'Confirmed', 'Leo', ['Clear']),
        labVisit('2026-12-28T04:00:00Z', 'Confirmed', 'Max'),
      ],
      'history',
      'Confirmed',
    );
    await page.answer('/dashboard/recent-reviews', []);
    await page.answer('/pets/3', { species: 'Cat', breed: 'Persian', petWeight: 4 });
    page.http.verify();

    expect(page.all('.subtitle')).toEqual(['Wed 30 Dec, 1 visit to come, at 1:00 PM']);
    const [results, comingIn] = [...page.screen.querySelectorAll('app-appointment-rows')];
    const names = (of: Element) =>
      [...of.querySelectorAll('.row-title')].map((e) => e.textContent?.trim());
    expect(names(results)).toEqual(['Max', 'Leo', 'Coco']);
    expect([...results.querySelectorAll('.end')].map(textOf)).toEqual([
      'Enter results for Max, Mon 28 Dec, 9:00 AM',
      'Mark done Leo, Yesterday, 9:00 AM',
      'Enter results for Coco, Today, 9:00 AM',
    ]);
    expect(names(comingIn)).toEqual(['Misty', 'Simba']);
    expect(page.all('.next .row-title')).toEqual(['Misty']);
    expect(page.all('.panel')).toEqual([
      'Up next: Misty Persian, 4 kg Today, 1:00 PM Urinalysis Ann Owner says Nervous around dogs',
    ]);
  });
});
