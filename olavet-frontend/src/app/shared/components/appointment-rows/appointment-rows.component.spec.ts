import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppointmentStatus, LabAppointmentSummary, VetAppointment } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { press, textOf } from '../../../../testing';
import { AppointmentItem, appointmentItem } from '../../appointment-item';
import { AppointmentRowsComponent } from './appointment-rows.component';

const visit = {
  vetAppointmentId: 7,
  appointmentDateTime: '2027-01-02T08:30:00Z', // 1:30 PM in the clinic
  appointmentType: 'Clinic',
  status: 'Pending',
  reason: 'Limping',
  petName: 'Bruno',
  petSpecies: 'Dog',
  petColor: 'Black and tan',
  ownerName: 'Mahnoor Khan',
  vetName: 'Dr. Ayesha Khan',
  location: '14-B Main Boulevard',
} as VetAppointment;
const tests = {
  labAppointmentId: 3,
  appointmentDateTime: '2027-01-02T09:00:00Z',
  status: 'Confirmed',
  petName: 'Mano',
  petSpecies: 'Cat',
  ownerName: 'Mahnoor Khan',
  labName: 'Johar Town Pet Lab',
  location: '31 Link Road',
  tests: [{ testName: 'Urinalysis', testResult: 'Clear' }, { testName: 'Kidney function' }],
} as LabAppointmentSummary;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AppointmentRowsComponent],
  template: `
    <app-appointment-rows
      [items]="items()"
      [byDay]="byDay()"
      [past]="past()"
      [onePet]="onePet()"
      [oneOwner]="oneOwner()"
      [next]="next()"
    >
      @if (confirming()) {
        <ng-template #end let-item
          ><button type="button">Confirm {{ item.id }}</button></ng-template
        >
      }
    </app-appointment-rows>
  `,
})
class HostComponent {
  readonly items = signal([visit, tests].map(appointmentItem));
  readonly byDay = signal(false);
  readonly past = signal(false);
  readonly onePet = signal(false);
  readonly oneOwner = signal(false);
  readonly confirming = signal(false);
  readonly next = signal<AppointmentItem | undefined>(undefined);
}

describe('AppointmentRowsComponent', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  function show(role: string, set: (host: HostComponent) => void = () => undefined) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { hasRole: (r: string) => r === role } },
      ],
    });
    const fixture = TestBed.createComponent(HostComponent);
    set(fixture.componentInstance);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const texts = (selector: string) => [...element.querySelectorAll(selector)].map(textOf);
    return { element, texts, fixture };
  }
  const at = (time: string, status: AppointmentStatus = 'Confirmed') =>
    appointmentItem({
      ...visit,
      vetAppointmentId: Date.parse(time),
      appointmentDateTime: time,
      status,
    });

  it('says when, which pet and what for, and opens it', () => {
    const { element, texts } = show('PetOwner');
    expect(texts('.at')).toEqual(['Sat 2 Jan 1:30 PM', 'Sat 2 Jan 2:00 PM']);
    expect(texts('.row-title')).toEqual(['Bruno', 'Mano']);
    expect(texts('.for')).toEqual(['Limping', 'Urinalysis, Kidney function']);
    expect([...element.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([
      '/appointments/7',
      '/appointments/lab/3',
    ]);
  });

  it('counts the tests without a result', () => {
    expect([visit, tests].map((a) => appointmentItem(a).resultsMissing)).toEqual([0, 1]);
  });

  it('tells an owner whom they will see, and where while it is still ahead', () => {
    const owner = show('PetOwner');
    expect(owner.texts('.who')).toEqual(['Dr. Ayesha Khan', 'Johar Town Pet Lab']);
    expect(owner.texts('.place')).toEqual(['14-B Main Boulevard', '31 Link Road']);

    const others = show('PetOwner', (host) =>
      host.items.set([
        appointmentItem({ ...visit, appointmentType: 'Video' }),
        at('2026-12-01T05:00:00Z', 'Completed'),
      ]),
    );
    expect(others.texts('.who')[0]).toBe('Dr. Ayesha Khan, by video');
    expect(others.texts('.place')).toEqual([]);
    expect(show('Vet').texts('.place')).toEqual([]);
  });

  it('names to staff the people they do not know already', () => {
    // A vet's own visits; for their patients' lab tests, also where.
    expect(show('Vet').texts('.who')).toEqual(['Mahnoor Khan', 'Mahnoor Khan Johar Town Pet Lab']);
    expect(show('Admin').texts('.who')[0]).toBe('Mahnoor Khan Dr. Ayesha Khan');
  });

  it("leaves the owner out on the owner's own page", () => {
    const on = (role: string) =>
      show(role, (host) => host.oneOwner.set(true))
        .texts('.who')
        .join();
    expect(on('Admin')).toBe('Dr. Ayesha Khan,Johar Town Pet Lab');
    expect(on('Vet')).not.toContain('Mahnoor Khan');
  });

  it('says how it stands, or what the page puts there', () => {
    // To its owner a confirmed visit is what one expects; to staff a request is something to answer.
    expect(show('PetOwner').texts('.end')).toEqual(['Unconfirmed', '']);
    expect(show('Vet').texts('.end')).toEqual(['Pending', '']);
    expect(show('Vet', (host) => host.confirming.set(true)).texts('.end')).toEqual([
      'Confirm 7',
      'Confirm 3',
    ]);
  });

  it('is an appointment book by day: each day of the clinic once, with the times in it', () => {
    const { texts } = show('Vet', (host) => {
      host.byDay.set(true);
      host.items.set(
        ['2026-12-30T08:30:00Z', '2027-01-02T08:30:00Z', '2027-01-02T19:30:00Z'].map((t) => at(t)),
      );
    });
    expect(texts('[role=heading]')).toEqual(['Today Wed 30 Dec', 'Sat 2 Jan', 'Sun 3 Jan']);
    expect(texts('.at')).toEqual(['1:30 PM', '1:30 PM', '12:30 AM']);
    expect(texts('.now')).toEqual([]); // nothing is over yet
  });

  it("marks the present among today's visits, and dims those that are done", () => {
    const today = (...visits: [time: string, status?: AppointmentStatus][]) =>
      show('Vet', (host) => {
        host.byDay.set(true);
        host.items.set(visits.map(([time, status]) => at(`2026-12-30T${time}:00Z`, status)));
      });
    // It is 10:00 AM: one visit is done, one is under way, one is ahead.
    const { element, texts } = today(['03:30', 'Completed'], ['04:30'], ['06:00']);
    expect(texts('.at, .now')).toEqual(['8:30 AM', '9:30 AM', 'Now: 10:00 AM', '11:00 AM']);
    expect(element.querySelectorAll('.closed')).toHaveLength(1);
    expect(texts('.end')).toEqual(['Done', '', '']);
    // One that nobody has closed still needs someone.
    expect(today(['03:30'], ['06:00']).element.querySelector('.closed')).toBeNull();
    // Once they have all begun, at the end.
    expect(today(['03:30'], ['04:30']).texts('li').at(-1)).toBe('Now: 10:00 AM');
  });

  it('folds what is done of a long morning into one row, and keeps what still needs someone', async () => {
    const morning = ['02:00', '02:30', '03:00', '03:30', '03:45'].map((t, i) =>
      at(`2026-12-30T${t}:00Z`, i ? 'Completed' : 'Confirmed'),
    );
    const { element, texts, fixture } = show('Vet', (host) => {
      host.byDay.set(true);
      host.items.set([...morning, at('2026-12-30T06:00:00Z')]);
    });
    expect(texts('.fold, .now, .at')).toEqual([
      'Show 4 done today',
      '7:00 AM',
      'Now: 10:00 AM',
      '11:00 AM',
    ]);
    press(element, 'Show 4 done today');
    await fixture.whenStable();
    expect(texts('.row-title')).toHaveLength(6);
    expect(texts('.fold')).toEqual([]);
  });

  it('is quieter about what has been: only what did not go as planned is said', () => {
    const { element, texts } = show('Vet', (host) => {
      host.byDay.set(true);
      host.past.set(true);
      host.items.set([
        at('2026-12-30T04:00:00Z', 'Completed'),
        at('2026-12-30T03:00:00Z', 'NoShow'),
        at('2026-12-29T03:00:00Z', 'Completed'),
      ]);
    });
    expect(texts('[role=heading]')).toEqual(['Today Wed 30 Dec', 'Yesterday Tue 29 Dec']);
    expect(texts('.at')).toEqual(['9:00 AM', '8:00 AM', '8:00 AM']);
    expect(texts('.end')).toEqual(['', 'No-show', '']);
    expect(element.querySelector('.closed, .now, .fold')).toBeNull();
  });

  it('makes the next one stand out', () => {
    const { element, texts } = show('Vet', (host) => host.next.set(host.items()[1]));
    expect(element.querySelectorAll('.next')).toHaveLength(1);
    expect(texts('.next .end')).toEqual(['Next']);
  });

  it("leads with the reason on a pet's own page", () => {
    const { texts } = show('Vet', (host) => host.onePet.set(true));
    expect(texts('a')).toEqual(['Limping', 'Urinalysis, Kidney function']);
    expect(texts('.who')).toEqual(['Dr. Ayesha Khan', 'Johar Town Pet Lab']);
  });
});
