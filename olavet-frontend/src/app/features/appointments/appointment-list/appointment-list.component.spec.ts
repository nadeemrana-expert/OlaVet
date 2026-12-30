import { TestBed } from '@angular/core/testing';
import { AppointmentListComponent } from './appointment-list.component';
import { LabAppointmentSummary, VetAppointment } from '../../../core/models';
import { TestPage, pageOf, textOf } from '../../../../testing';

const tomorrow = new Date(Date.now() + 86_400_000).toISOString();

const visit = {
  vetAppointmentId: 7,
  appointmentDateTime: tomorrow,
  appointmentType: 'Clinic',
  status: 'Pending',
  reason: 'Limping',
  petName: 'Biscuit',
  ownerName: 'Ann Owner',
  vetName: 'Dr. Ayesha Khan',
} as VetAppointment;

const labVisit = {
  labAppointmentId: 9,
  appointmentDateTime: tomorrow,
  status: 'Pending',
  petName: 'Biscuit',
  ownerName: 'Ann Owner',
  labName: 'City Lab',
  tests: [{ testName: 'Urinalysis' }],
} as LabAppointmentSummary;

describe('AppointmentListComponent', () => {
  const open = (role: string, at = '/appointments', permissions: string[] = []) =>
    TestPage.open(AppointmentListComponent, { role, at, session: { permissions } });

  it("starts with what is coming up for an owner's pets, at the vet and at the lab, in one list", async () => {
    const page = await open('PetOwner');
    expect(page.text).toContain('Loading visits');
    expect(await page.answer('/appointments/vet', pageOf([visit]))).toMatchObject({
      when: 'upcoming',
    });
    const sooner = new Date(Date.now() + 3_600_000).toISOString();
    await page.answer(
      '/appointments/lab',
      pageOf([{ ...labVisit, petName: 'Coco', appointmentDateTime: sooner }]),
    );
    expect(page.all('.row-title')).toEqual(['Coco', 'Biscuit']);
    expect(page.all('.who')).toEqual(['City Lab', 'Dr. Ayesha Khan']);
    expect(page.text).not.toContain('Loading visits');
  });

  it("switches between vet and lab in an owner's history, and keeps both in the address", async () => {
    const page = await open('PetOwner', '/appointments?when=history');
    await page.answer('/appointments/vet', pageOf([]));
    expect(page.text).toContain('No past visits');

    await page.press('Lab tests');
    expect(
      await page.answer(
        '/appointments/lab',
        pageOf([{ ...labVisit, status: 'Cancelled' as const }]),
      ),
    ).toEqual({ when: 'history', page: '1', pageSize: '20' });
    expect(page.text).toContain('Urinalysis City Lab');
    expect(page.all('.end')).toEqual(['Cancelled']);
    expect(page.screen.querySelector('a[href="/appointments/lab/9"]')).not.toBeNull();
    expect(page.url).toBe('/appointments?when=history&kind=lab');
  });

  it('opens with the filters it was linked with, and can clear them', async () => {
    const page = await open('Admin', '/appointments?when=history&status=Confirmed&search=ann');
    const filters = { when: 'history', status: 'Confirmed', search: 'ann' };
    expect(await page.answer('/appointments/vet', pageOf([]))).toMatchObject(filters);
    expect(page.screen.querySelector<HTMLInputElement>('input[type=search]')!.value).toBe('ann');
    expect(page.text).toContain('Nothing matches');

    await page.press('Clear the filters');
    expect(await page.answer('/appointments/vet', pageOf([visit]))).toEqual({
      when: 'history',
      page: '1',
      pageSize: '20',
    });
  });

  it('keeps what is done today on the day of whoever works there', async () => {
    const page = await open('Vet');
    const now = new Date().toISOString();
    const done = { ...visit, petName: 'Max', appointmentDateTime: now, status: 'Completed' };
    const asked = await page.answer('/appointments/vet', pageOf([done, visit]));
    expect(asked).toMatchObject({ when: 'fromToday' });
    expect(page.all('.closed .row-title')).toEqual(['Max']);
  });

  it('lists what has been under its days, for staff', async () => {
    const page = await open('Vet', '/appointments?when=history');
    const past = { ...visit, appointmentDateTime: '2026-12-01T06:00:00Z' };
    await page.answer(
      '/appointments/vet',
      pageOf([
        { ...past, status: 'NoShow' },
        { ...past, vetAppointmentId: 8, status: 'Completed' },
      ]),
    );
    expect(page.all('.day')).toHaveLength(1);
    expect(page.all('.end')).toEqual(['No-show', '']);
  });

  it('lets a vet confirm a request from the list', async () => {
    const page = await open('Vet');
    await page.answer('/appointments/vet', pageOf([visit]));
    await page.press('Confirm', page.screen.querySelector('.end')!);
    const change = page.request('/appointments/vet/7/status');
    expect(change.request.body).toEqual({ status: 'Confirmed' });
    change.flush({});
    await page.settle();
    await page.answer('/appointments/vet', pageOf([{ ...visit, status: 'Confirmed' }]));
    expect(page.all('.end')).toEqual(['']);
  });

  it("only shows a vet their patients' lab tests: the lab confirms those", async () => {
    const page = await open('Vet', '/appointments?kind=lab');
    await page.answer('/appointments/lab', pageOf([labVisit]));
    expect(page.text).toContain('City Lab');
    expect(page.all('app-visit-step')).toEqual(['Unconfirmed']);
  });

  it("asks only for the lab's appointments for a technician, whom the API refuses vet visits", async () => {
    const page = await open('LabTechnician');
    await page.answer('/appointments/lab', pageOf([labVisit]));
    expect(page.text).toContain('Ann Owner');
    // Their own lab's name would repeat on every row, and there is no other kind to switch to.
    expect(page.text).not.toContain('City Lab');
    expect(page.text).not.toContain('Vet visits');
  });

  it("shows only one vet's visits when asked to", async () => {
    const page = await open('Admin', '/appointments?vetId=2');
    expect(await page.answer('/appointments/vet', pageOf([visit]))).toMatchObject({ vetId: '2' });
    expect(page.text).toContain('Only visits with Dr. Ayesha Khan');
  });

  it('offers booking only to users who may create appointments', async () => {
    const reader = await open('Admin');
    await reader.answer('/appointments/vet', pageOf([]));
    expect(reader.text).not.toContain('Book a visit');
    TestBed.resetTestingModule();

    const booker = await open('Admin', '/appointments', ['appointments.create']);
    await booker.answer('/appointments/vet', pageOf([]));
    const button = () => booker.screen.querySelector('.page-header .btn');
    expect(textOf(button())).toBe('Book a visit');
    await booker.press('Lab tests');
    await booker.answer('/appointments/lab', pageOf([]));
    expect(textOf(button())).toBe('Book tests');
    expect(button()!.getAttribute('href')).toBe('/appointments/new?kind=lab');
  });

  it('can try again after a failure', async () => {
    const page = await open('Vet');
    await page.fail('/appointments/vet');
    expect(page.text).toContain('could not be loaded');
    await page.press('Try again');
    await page.answer('/appointments/vet', pageOf([visit]));
    expect(page.text).toContain('Biscuit');
  });
});
