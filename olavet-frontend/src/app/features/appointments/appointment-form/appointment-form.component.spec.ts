import { TestPage, pageOf, textOf } from '../../../../testing';
import { AppointmentFormComponent } from './appointment-form.component';

const biscuit = { petId: 1, petOwnerId: 5, name: 'Biscuit', species: 'Dog' };
const mano = { petId: 2, petOwnerId: 5, name: 'Mano', species: 'Cat' };
const ayesha = {
  vetId: 2,
  vetName: 'Dr. Ayesha Khan',
  specialization: 'General practice',
  clinicLocation: 'Gulberg Pet Clinic',
  fee: 2500,
  averageRating: 4.7,
  reviewCount: 10,
  takesBookings: true,
  nextAvailableAt: '2026-12-31T05:00:00Z', // Thursday, 10:00 AM
};
const bilal = {
  ...ayesha,
  vetId: 3,
  vetName: 'Dr. Bilal Ahmed',
  nextAvailableAt: '2026-12-30T10:00:00Z',
};
const full = { ...ayesha, vetId: 4, vetName: 'Dr. Full', nextAvailableAt: null };
const away = { ...ayesha, vetId: 6, vetName: 'Dr. Away', takesBookings: false };
const lab = {
  labId: 3,
  labName: 'City Lab',
  labAddress: '1 Mall Road',
  discount: 10,
  isActive: true,
};
const closedLab = { ...lab, labId: 4, labName: 'Closed Lab', isActive: false };
const tests = [
  { labTestId: 10, labTestName: 'CBC', listPrice: 1000, price: 900, turnaroundTimeHours: 24 },
  { labTestId: 11, labTestName: 'X-ray', listPrice: 1800, price: 1800 },
];
const slot = (startTime: string, isAvailable = true) => ({
  startTime,
  endTime: startTime,
  isAvailable,
});
const TEN = '2026-12-31T05:00:00Z';
const SIX = '2026-12-31T13:00:00Z';
const slots = [slot(TEN), slot('2026-12-31T05:30:00Z', false), slot(SIX)];
const thursdayAndFriday = ['Thursday', 'Friday'].map((dayOfWeek) => ({ dayOfWeek }));

describe('AppointmentFormComponent', () => {
  // 2:10 PM in the clinic, Wednesday
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T09:10:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  async function open(query = '', { pets = [biscuit, mano], wallet = 5000, admin = false } = {}) {
    const page = await TestPage.open(AppointmentFormComponent, {
      role: admin ? 'Admin' : 'PetOwner',
      session: admin ? {} : { petOwnerId: 5 },
      at: `/appointments/new${query}`,
    });
    if (!admin) {
      await page.answer('/pets', pageOf(pets));
      await page.answer('/petowners/5', { petOwnerId: 5, ownerName: 'Ann', wallet });
    }
    await page.answer('/vets', pageOf([ayesha, full, away, bilal]));
    await page.answer('/labs', pageOf([lab, closedLab]));
    return page;
  }
  const choose = async (page: TestPage, text: string) => {
    const label = [...page.screen.querySelectorAll('label')].find((l) =>
      textOf(l).startsWith(text),
    );
    label!.querySelector('input')!.click();
    await page.settle();
  };
  const answerVet = async (page: TestPage, vetId = 2, free = slots) => {
    await page.answer(`/vets/${vetId}/details`, { vetId, availability: thursdayAndFriday });
    return page.answer('/appointments/vet/available-slots', free);
  };
  const checked = (page: TestPage) =>
    [...page.screen.querySelectorAll('input:checked')].map((i) => textOf(i.closest('label')));
  const payButton = (page: TestPage) =>
    page.screen.querySelector<HTMLButtonElement>('.panel .btn-primary')!;
  const bill = (page: TestPage) => page.all('.panel')[0];

  it('offers the vets who take bookings, the soonest first and the full ones last', async () => {
    const page = await open();
    expect(page.all('.vets .row-title')).toEqual([
      'Dr. Bilal Ahmed',
      'Dr. Ayesha Khan',
      'Dr. Full',
    ]);
    expect(page.all('.vets .free').at(-1)).toBe('Full for two weeks');
    expect(bill(page)).toContain('Choose a pet');
    expect(payButton(page).disabled).toBe(true);
  });

  it("shows the vet's free times on the first day that has one, and books", async () => {
    const page = await open();
    await choose(page, 'Biscuit');
    await choose(page, 'Dr. Ayesha Khan');
    expect(await answerVet(page)).toEqual({ vetId: '2', date: '2026-12-31' });
    expect(page.all('.times label')).toEqual(['10:00 AM', '6:00 PM']);
    expect(page.all('.part > p')).toEqual(['Morning', 'Evening']);
    const days = [...page.screen.querySelectorAll<HTMLInputElement>('.days input')];
    expect(days.map((d) => !d.disabled).slice(0, 4)).toEqual([false, true, true, false]);
    expect(bill(page)).toContain('Choose a time');
    expect(payButton(page).disabled).toBe(true);

    await choose(page, '10:00 AM');
    await choose(page, 'By video');
    const reason = page.screen.querySelector<HTMLTextAreaElement>('#reason')!;
    reason.value = ' Limping ';
    reason.dispatchEvent(new Event('input'));
    expect(bill(page)).toMatch(/^Biscuit's visit Tomorrow, 10:00 AM Dr. Ayesha Khan By video Fee/);
    await page.press('Book and pay Rs 2,500');
    const post = page.request('/appointments/vet');
    expect(post.request.body).toEqual({
      petId: 1,
      petOwnerId: 5,
      vetId: 2,
      appointmentType: 'Video',
      appointmentDateTime: TEN,
      reason: 'Limping',
      expectedTotal: 2500,
    });
    expect(payButton(page).disabled).toBe(true);
    post.flush({ vetAppointmentId: 42 });
    await vi.waitFor(() => expect(page.url).toBe('/appointments/42'));
  });

  it('takes pet, vet and time from the address, and lets another vet be chosen', async () => {
    const page = await open(`?petId=2&vetId=2&at=${SIX}`);
    await answerVet(page);
    expect(checked(page).join()).toMatch(/^Mano,Dr. Ayesha Khan.*6:00 PM,At the clinic/);
    expect(page.all('.vets .row-title')).toEqual(['Dr. Ayesha Khan']);
    expect(payButton(page).disabled).toBe(false);
    await page.press('Choose another vet');
    expect(page.all('.vets .row-title')).toHaveLength(3);

    // Whoever points at one has decided: the others make room again.
    page.screen.querySelector('.vets label')!.dispatchEvent(new Event('pointerdown'));
    await choose(page, 'Dr. Bilal Ahmed');
    expect(page.all('.vets .row-title')).toEqual(['Dr. Bilal Ahmed']);
    expect(payButton(page).disabled).toBe(true);
  });

  it('ignores what the address names but nobody can book', async () => {
    const page = await open('?petId=99&vetId=6&at=2020-01-01T05:00:00Z');
    expect(checked(page)).toEqual(['At the clinic']);
    expect(page.all('.vets .row-title')).toHaveLength(3);
    page.http.verify();
  });

  it('has an only pet chosen already', async () => {
    const page = await open('', { pets: [biscuit] });
    expect(checked(page)).toContain('Biscuit');
  });
  it('asks an owner without a pet to add one', async () => {
    const page = await open('', { pets: [] });
    expect(page.all('a.btn-primary')).toEqual(['Add a pet']);
    expect(page.screen.querySelector('app-checkout')).toBeNull();
  });

  it('leaves out times that have passed, and says when a day has none', async () => {
    const page = await open('?petId=1&vetId=3');
    await answerVet(page, 3, [slot('2026-12-30T09:00:00Z')]);
    expect(page.all('.times label')).toEqual([]);
    expect(page.text).toContain('Next free: Today, 3:00 PM');
  });

  it('reaches later days by their date', async () => {
    const page = await open('?petId=1&vetId=2');
    await answerVet(page);
    await page.press('Another day');
    const date = page.screen.querySelector<HTMLInputElement>('#other-day')!;
    expect(date.max).toBe('2027-03-30');
    date.value = '2027-02-12';
    date.dispatchEvent(new Event('change'));
    await page.settle();
    await page.answer('/appointments/vet/available-slots', [], { date: '2027-02-12' });
    expect(page.text).toContain('Nothing is free on Fri 12 Feb');
  });

  it('says so at the times when someone else was faster, and keeps the rest', async () => {
    const page = await open(`?petId=1&vetId=2&at=${TEN}`);
    await answerVet(page);
    await page.press('Book and pay');
    await page.fail('/appointments/vet', 409);
    await page.answer('/appointments/vet/available-slots', [slot(TEN, false), slot(SIX)]);
    await page.answer('/vets/2/details', { vetId: 2, availability: thursdayAndFriday });
    await page.answer('/petowners/5', { petOwnerId: 5, wallet: 5000 });
    expect(page.all('[role=alert]')).toEqual([
      '10:00 AM has just been taken. Choose another time.',
    ]);
    expect(page.all('.times label')).toEqual(['6:00 PM']);
    expect(checked(page)).toContain('Biscuit');
    expect(payButton(page).disabled).toBe(true);
  });

  it('says so on the bill when the fee has changed meanwhile, and books at the new one', async () => {
    const page = await open(`?petId=1&vetId=2&at=${TEN}`);
    await answerVet(page);
    await page.press('Book and pay Rs 2,500');
    await page.fail('/appointments/vet', 409);
    await page.answer('/appointments/vet/available-slots', slots);
    await page.answer('/petowners/5', { petOwnerId: 5, wallet: 5000 });
    expect(page.all('[role=alert]')).toEqual([]); // not before it is known why
    await page.answer('/vets/2/details', {
      vetId: 2,
      fee: 3000,
      availability: thursdayAndFriday,
    });
    expect(page.all('[role=alert]')).toEqual([
      'The price has changed from Rs 2,500 to Rs 3,000. Nothing has been paid.',
    ]);
    expect(checked(page).join()).toContain('10:00 AM');
    await page.press('Book and pay Rs 3,000');
    expect(page.request('/appointments/vet').request.body.expectedTotal).toBe(3000);
    expect(page.all('[role=alert]')).toEqual([]);
  });

  it("says so when a lab's prices have changed meanwhile, until other tests are chosen", async () => {
    const page = await open('?kind=lab&petId=1&labId=3');
    await page.answer('/labs/3/tests', tests);
    await choose(page, 'CBC');
    await choose(page, '4:00 PM');
    await page.press('Book and pay Rs 900');
    await page.fail('/appointments/lab', 409);
    await page.answer('/petowners/5', { petOwnerId: 5, wallet: 5000 });
    await page.answer('/labs/3/tests', [{ ...tests[0], price: 950 }, tests[1]]);
    expect(page.all('[role=alert]')[0]).toContain('from Rs 900 to Rs 950');
    await choose(page, 'X-ray');
    expect(page.all('[role=alert]')).toEqual([]);
  });

  it("won't book when the wallet holds less than the price", async () => {
    const page = await open(`?petId=1&vetId=2&at=${TEN}`, { wallet: 1000 });
    await answerVet(page);
    expect(bill(page)).toContain('Rs 1,500 short. The clinic can top it up.');
    expect(payButton(page).disabled).toBe(true);
  });

  it("totals the chosen tests at the lab's prices and books them", async () => {
    const page = await open('?petId=1');
    await page.press('Lab tests');
    expect(page.all('h1')).toEqual(['Book tests']);
    expect(checked(page)).toContain('Biscuit'); // the pet stays
    expect(page.text).not.toContain('Closed Lab');
    await choose(page, 'City Lab');
    await page.answer('/labs/3/tests', tests);
    expect(page.all('.tests s')).toEqual(['Rs 1,000']);
    await choose(page, 'CBC');
    await choose(page, 'X-ray');
    expect(bill(page)).toContain('CBC Rs 900 X-ray Rs 1,800 Total Rs 2,700');
    expect(page.all('.times label')[0]).toBe('2:30 PM');
    expect(page.all('.times label').at(-1)).toBe('7:30 PM');
    await choose(page, '4:00 PM');
    await page.press('Book and pay Rs 2,700');
    const post = page.request('/appointments/lab');
    expect(post.request.body).toEqual({
      petId: 1,
      petOwnerId: 5,
      labId: 3,
      appointmentDateTime: '2026-12-30T11:00:00.000Z',
      notes: undefined,
      testIds: [10, 11],
      expectedTotal: 2700,
    });
    post.flush({ labAppointmentId: 77 });
    await vi.waitFor(() => expect(page.url).toBe('/appointments/lab/77'));
  });

  it('stops at twenty tests', async () => {
    const page = await open('?kind=lab&petId=1&labId=3');
    const many = Array.from({ length: 21 }, (_, i) => ({
      ...tests[0],
      labTestId: i + 1,
      labTestName: `Test ${i + 1}.`,
    }));
    await page.answer('/labs/3/tests', many);
    for (let i = 1; i <= 20; i++) await choose(page, `Test ${i}.`);
    const boxes = [...page.screen.querySelectorAll<HTMLInputElement>('.tests input')];
    expect(boxes.map((b) => b.disabled).lastIndexOf(true)).toBe(20);
    expect(boxes.filter((b) => b.disabled)).toHaveLength(1);
  });

  it("books for any owner's pet as an admin, from that owner's wallet", async () => {
    const page = await open(`?petId=1&vetId=2&at=${TEN}`, { admin: true });
    await page.answer('/pets/1', { ...biscuit, ownerName: 'Ann' });
    await page.answer('/petowners/5', { petOwnerId: 5, ownerName: 'Ann', wallet: 1000 });
    await answerVet(page);
    expect(bill(page)).toContain("Ann's wallet Rs 1,000 Rs 1,500 short. Top it up");
    expect(payButton(page).disabled).toBe(true);
  });
});
