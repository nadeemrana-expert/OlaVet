import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { press, signIn, textOf } from '../../../../testing';
import { AppointmentItem } from '../../appointment-item';
import { VisitStepComponent } from './visit-step.component';

const NOW = new Date('2026-12-30T05:00:00Z'); // 10:00 AM in the clinic
const visit = (given: Partial<AppointmentItem>): AppointmentItem => ({
  kind: 'vet',
  id: 7,
  link: ['/appointments', 7],
  at: '2026-12-30T04:00:00Z',
  status: 'Confirmed',
  petId: 1,
  petName: 'Bruno',
  petSpecies: 'Dog',
  ownerName: 'Ann',
  provider: 'Dr. Khan',
  what: 'Limping',
  byVideo: false,
  resultsMissing: 0,
  ...given,
});

describe('VisitStepComponent', () => {
  beforeEach(() => vi.useFakeTimers({ now: NOW, toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  function show(role: string, given: Partial<AppointmentItem>, cameOrNot = false) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    signIn(role);
    const fixture = TestBed.createComponent(VisitStepComponent);
    fixture.componentRef.setInput('item', visit(given));
    fixture.componentRef.setInput('cameOrNot', cameOrNot);
    fixture.detectChanges();
    return fixture;
  }
  const says = (role: string, given: Partial<AppointmentItem>) =>
    textOf(show(role, given).nativeElement as Element);

  it('is to confirm a request, and to close a visit once it has begun', () => {
    const later = '2026-12-30T09:00:00Z';
    expect(says('Vet', { status: 'Pending', at: later })).toBe('Confirm Bruno, Today, 2:00 PM');
    expect(says('Vet', {})).toBe('Mark done Bruno, Today, 9:00 AM');
    expect(says('Vet', { at: later })).toBe('');
    expect(says('Vet', { status: 'Completed' })).toBe('');
  });

  it("leads a lab to the results that are missing, and doesn't confirm for a day that is gone", () => {
    const tests = { kind: 'lab', link: ['/appointments', 'lab', 7], resultsMissing: 2 } as const;
    const fixture = show('LabTechnician', { ...tests, link: [...tests.link] });
    const link = (fixture.nativeElement as Element).querySelector('a')!;
    expect(textOf(link)).toBe('Enter results for Bruno, Today, 9:00 AM');
    expect(link.getAttribute('href')).toBe('/appointments/lab/7');
    expect(says('LabTechnician', { kind: 'lab', resultsMissing: 0 })).toContain('Mark done');
    expect(says('Vet', { status: 'Pending', at: '2026-12-29T09:00:00Z' })).toBe('Never answered');
  });

  it('shows where it stands to anyone who has no step to take', () => {
    expect(says('PetOwner', { status: 'Pending', at: '2026-12-31T09:00:00Z' })).toBe('Unconfirmed');
    const missing = { kind: 'lab', at: '2026-12-29T09:00:00Z', resultsMissing: 1 } as const;
    expect(says('Vet', missing)).toBe('No results yet');
  });

  it('leaves closing to the vet or lab until their day is over, then an admin can', () => {
    expect(says('Admin', { at: '2026-12-30T03:00:00Z' })).toBe('');
    expect(says('Admin', { at: '2026-12-29T09:00:00Z' })).toContain('Mark done');
    expect(says('Admin', { status: 'Pending', at: '2026-12-31T09:00:00Z' })).toContain('Confirm');
  });

  it('takes both answers where the list asks whether they came, and asks again before a no-show', async () => {
    const fixture = show('Vet', { at: '2026-12-28T09:00:00Z' }, true);
    const http = TestBed.inject(HttpTestingController);
    const element = fixture.nativeElement as HTMLElement;
    const buttons = [...element.querySelectorAll('.btn-sm')].map(textOf);
    expect(buttons).toEqual([
      'Came Bruno, Mon 28 Dec, 2:00 PM',
      'No-show Bruno, Mon 28 Dec, 2:00 PM',
    ]);

    press(element, 'No-show');
    await fixture.whenStable();
    expect(textOf(element.querySelector('dialog'))).toContain("Bruno didn't come?");
    http.expectNone('/api/appointments/vet/7/status');
    press(element, 'Close as no-show');
    const request = http.expectOne('/api/appointments/vet/7/status');
    expect(request.request.body).toEqual({ status: 'NoShow' });
  });

  it('says that it is done, and can be tried again when it failed', async () => {
    const fixture = show('Vet', {});
    const done = vi.fn();
    fixture.componentInstance.done.subscribe(done);
    const http = TestBed.inject(HttpTestingController);
    const element = fixture.nativeElement as HTMLElement;

    press(element, 'Mark done');
    http.expectOne('/api/appointments/vet/7/status').flush(null, { status: 500, statusText: 'x' });
    await fixture.whenStable();
    expect(done).not.toHaveBeenCalled();

    press(element, 'Mark done');
    const request = http.expectOne('/api/appointments/vet/7/status');
    expect(request.request.body).toEqual({ status: 'Completed' });
    request.flush({});
    expect(done).toHaveBeenCalledOnce();
  });
});
