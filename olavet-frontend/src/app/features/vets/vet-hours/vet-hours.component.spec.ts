import { TestBed } from '@angular/core/testing';
import { Availability, DayOfWeek } from '../../../core/models';
import { UnsavedChanges } from '../../../shared/unsaved-changes';
import { TestPage, textOf } from '../../../../testing';
import { VetHoursComponent } from './vet-hours.component';

const hours = (
  dayOfWeek: DayOfWeek,
  startTime: string,
  endTime: string,
  slotDurationMinutes = 30,
): Availability => ({ dayOfWeek, startTime, endTime, slotDurationMinutes });

const MONDAY = [hours('Monday', '10:00', '14:00'), hours('Monday', '17:00', '20:00')];

describe('VetHoursComponent', () => {
  let page: TestPage;

  async function open(availability: Availability[], role = 'Vet', withAccount = 3) {
    page = await TestPage.open(VetHoursComponent, {
      role,
      session: { vetId: role === 'Vet' ? 3 : null },
      at: '/vets/3/hours',
      path: 'vets/:id/hours',
    });
    if (role === 'Admin') await page.answer('/staff', [{ role: 'Vet', entityId: withAccount }]);
    await page.answer('/vets/3/details', { vetName: 'Dr. Ayesha Khan', availability });
  }
  const row = (day: DayOfWeek) =>
    [...page.screen.querySelectorAll('.rows > li')].find((li) => textOf(li).startsWith(day))!;
  const times = (day: DayOfWeek) => [
    ...row(day).querySelectorAll<HTMLInputElement>('input[type=time]'),
  ];
  const shown = (day: DayOfWeek) =>
    times(day)
      .map((time) => time.value)
      .join(' ');
  /** Types into a field, and stays in it. */
  async function type(input: HTMLInputElement, value: string) {
    input.focus();
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await page.settle();
  }
  async function choose(label: string) {
    const labels = [...page.screen.querySelectorAll('label')];
    labels.find((l) => textOf(l) === label)!.click();
    await page.settle();
  }
  const bar = () => page.all('.save-bar > span')[0];
  const saveButton = () => page.screen.querySelector<HTMLButtonElement>('.save-bar .btn-primary')!;
  /** The API agrees to what it is asked to store, which is returned. */
  async function saved() {
    const put = page.request('/vets/3/availability');
    expect(put.request.method).toBe('PUT');
    const { windows } = put.request.body as { windows: Availability[] };
    put.flush(windows);
    await page.settle();
    return windows;
  }

  it('is the week, with how many visits each day has room for', async () => {
    await open([...MONDAY, hours('Tuesday', '10:00', '14:00')]);

    expect(page.all('.day')).toEqual([
      'Monday Room for 14 visits',
      'Tuesday Room for 8 visits',
      ...['Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => `${day} Closed`),
    ]);
    expect(page.text).toContain('Room for 22 visits a week');
    expect(page.all('.back-link')).toEqual(['Profile and hours']);
    expect(bar()).toBeUndefined();
  });

  it('opens a day with the hours of the open day before it, and saves the whole week', async () => {
    await open(MONDAY);
    await choose('Open on Wednesday');
    expect(shown('Wednesday')).toBe('10:00 14:00 17:00 20:00');
    await type(times('Wednesday')[3], '19:00');
    expect(bar()).toBe('Not saved yet');
    expect(TestBed.inject(UnsavedChanges).mayLeave()).not.toBe(true);

    await page.press('Save');
    expect(await saved()).toEqual([
      ...MONDAY,
      hours('Wednesday', '10:00', '14:00'),
      hours('Wednesday', '17:00', '19:00'),
    ]);
    expect(TestBed.inject(UnsavedChanges).mayLeave()).toBe(true);
    expect(page.url).toBe('/vets/3');
  });

  it('starts a new week with the usual day', async () => {
    await open([]);
    expect(page.text).toContain('No hours yet, so nobody can book a visit');

    await choose('Open on Friday');
    await page.press('Save');
    expect(await saved()).toEqual([hours('Friday', '09:00', '17:00')]);
  });

  it('forgets nothing when a day is closed and opened again', async () => {
    await open(MONDAY);
    await choose('Open on Monday');
    expect(bar()).toBe('Not saved yet');

    await choose('Open on Monday');
    expect(shown('Monday')).toBe('10:00 14:00 17:00 20:00');
    expect(bar()).toBeUndefined();
  });

  it('divides a day with a break, and takes hours away', async () => {
    await open([hours('Monday', '09:00', '17:00')]);
    await page.press('Add a break', row('Monday'));
    expect(shown('Monday')).toBe('09:00 13:00 14:00 17:00');
    expect(document.activeElement).toBe(times('Monday')[1]);

    row('Monday').querySelector<HTMLElement>('.btn-icon')!.click();
    await page.settle();
    expect(shown('Monday')).toBe('14:00 17:00');
  });

  it("puts one day's hours on every open day, while there is one that differs", async () => {
    await open([hours('Tuesday', '09:00', '12:00'), hours('Saturday', '10:00', '14:00')]);
    await page.press("Use Tuesday's hours on every open day");

    expect(shown('Saturday')).toBe('09:00 12:00');
    expect(page.all('.day')).toContain('Monday Closed');
    expect(page.text).not.toContain('on every open day');
  });

  it('says what is wrong once the day was left, and waits with saving until it is right', async () => {
    await open(MONDAY);
    const end = times('Monday')[1];
    await type(end, '18:00');
    expect(page.all('.error')).toEqual([]);

    end.blur();
    await page.settle();
    expect(page.all('.error')).toEqual(['These hours overlap']);
    expect(times('Monday').every((time) => time.ariaInvalid === 'true')).toBe(true);
    expect(bar()).toBe('Check Monday');
    expect(saveButton().disabled).toBe(true);

    await type(end, '16:00');
    expect(page.all('.error')).toEqual([]);
    expect(saveButton().disabled).toBe(false);
  });

  it('sends nothing wrong, even when Save is pressed before the day was left', async () => {
    await open(MONDAY);
    await type(times('Monday')[0], '');
    await page.press('Save');
    page.http.expectNone('/api/vets/3/availability');
  });

  it('has one length for every visit', async () => {
    await open(MONDAY);
    await choose('45 min');
    expect(page.all('.day')[0]).toBe('Monday Room for 9 visits');

    await choose('Other');
    const minutes = page.screen.querySelector<HTMLInputElement>('#otherLength')!;
    await type(minutes, '5');
    minutes.blur();
    await page.settle();
    expect(page.all('.error')).toEqual(['Enter 10 to 240 minutes']);
    expect(bar()).toBe('Check the length of a visit');

    await type(minutes, '40');
    await page.press('Save');
    expect(await saved()).toEqual(MONDAY.map((h) => ({ ...h, slotDurationMinutes: 40 })));
  });

  it('says that several lengths become one, which alone is no change', async () => {
    await open([
      MONDAY[0],
      { ...MONDAY[1], slotDurationMinutes: 45 },
      hours('Friday', '9:00', '12:00'),
    ]);
    expect(page.text).toContain('So far a visit lasts 30 or 45 minutes, depending on when it is.');
    expect(page.text).toContain('Saving makes them all 30, unless you choose another length.');
    expect(bar()).toBeUndefined();

    await choose('30 min');
    expect(page.text).not.toContain('So far a visit lasts');
    await page.press('Save');
    expect((await saved()).map((h) => h.slotDurationMinutes)).toEqual([30, 30, 30]);
  });

  it('asks before it saves a week without hours', async () => {
    await open(MONDAY);
    await choose('Open on Monday');
    await page.press('Save');
    page.http.expectNone('/api/vets/3/availability');

    await page.press('Save without hours');
    expect(await saved()).toEqual([]);
    expect(page.url).toBe('/vets/3');
  });

  it('brings back what is stored, and keeps the changes when saving fails', async () => {
    await open(MONDAY);
    await choose('Open on Sunday');
    await page.press('Save');
    await page.fail('/vets/3/availability');
    expect(bar()).toBe('Not saved yet');
    expect(shown('Sunday')).toBe('10:00 14:00 17:00 20:00');

    await page.press('Discard');
    expect(page.all('.day')[6]).toBe('Sunday Closed');
    expect(bar()).toBeUndefined();
  });

  it('tells an admin that a new vet needs an account, and stays there after saving', async () => {
    await open([], 'Admin', 8);
    expect(page.all('.back-link')).toEqual(['Dr. Ayesha Khan']);
    expect(page.all('.notice')).toEqual([
      "Dr. Ayesha Khan can't sign in yet. When the hours are done, create an account for them.",
    ]);

    await choose('Open on Monday');
    await page.press('Save');
    await saved();
    expect(page.url).toBe('/vets/3/hours');
    expect(textOf(document.activeElement)).toContain('create an account');
  });

  it('leads an admin back to a vet who has an account', async () => {
    await open([], 'Admin');
    expect(page.all('.notice')).toEqual([]);

    await choose('Open on Monday');
    await page.press('Save');
    await saved();
    expect(page.url).toBe('/vets/3');
  });
});
