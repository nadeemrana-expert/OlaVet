import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { VetHoursComponent, windowProblems } from './vet-hours.component';
import { AuthService } from '../../../core/services/auth.service';
import { AuthResponse, Availability, VetDetails } from '../../../core/models';

@Component({ template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class ProfileStubComponent {}

const details = (availability: Availability[]): VetDetails => ({
  vetId: 3,
  vetName: 'Dr. Ayesha Khan',
  fee: 2500,
  contactNumber: '0300-0000000',
  isActive: true,
  takesBookings: true,
  averageRating: 0,
  reviewCount: 0,
  qualifications: [],
  services: [],
  availability,
});

const monday = (startTime: string, endTime: string): Availability => ({
  dayOfWeek: 'Monday',
  startTime,
  endTime,
  slotDurationMinutes: 30,
});

describe('VetHoursComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'vets/:id/hours', component: VetHoursComponent },
          { path: 'vets/:id', component: ProfileStubComponent },
        ]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const signIn = (roles: string[], vetId: number | null) => {
    TestBed.inject(AuthService).login({ email: 'a@b.test', password: 'x' }).subscribe();
    http
      .expectOne('/api/auth/login')
      .flush({ accessToken: 't', roles, permissions: ['vets.update'], vetId } as AuthResponse);
  };

  const open = async (availability: Availability[]) => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/vets/3/hours');
    http.expectOne('/api/vets/3/details').flush(details(availability));
    await harness.fixture.whenStable();
    const el = harness.routeNativeElement as HTMLElement;
    const button = (text: string) =>
      [...el.querySelectorAll('button')].find((b) => b.textContent?.includes(text))!;
    return { harness, el, button };
  };

  it('flags overlapping windows on the same day on both of them, and blocks saving', async () => {
    signIn(['Vet'], 3);
    const { el, button } = await open([monday('09:00', '12:00'), monday('11:00', '14:00')]);

    expect(el.querySelectorAll('.problem').length).toBe(2);
    expect(el.textContent).toContain('Overlaps the 11:00–14:00 window on Monday');
    expect(button('Save hours').disabled).toBe(true);
    // http.verify() in afterEach: nothing was sent.
  });

  it('saves a valid timetable and goes back to the profile', async () => {
    signIn(['Admin'], null);
    const { harness, button } = await open([monday('09:00', '12:00')]);

    button('Add hours').click();
    await harness.fixture.whenStable();
    button('Save hours').click();
    await harness.fixture.whenStable();

    const put = http.expectOne('/api/vets/3/availability');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({
      windows: [
        monday('09:00', '12:00'),
        { dayOfWeek: 'Tuesday', startTime: '09:00', endTime: '17:00', slotDurationMinutes: 30 },
      ],
    });
    put.flush([]);
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/vets/3');
  });

  it('asks before saving an empty timetable', async () => {
    signIn(['Vet'], 3);
    const { harness, el, button } = await open([monday('09:00', '12:00')]);

    (el.querySelector('.btn-icon.danger') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    button('Save hours').click();
    await harness.fixture.whenStable();
    expect(el.querySelector('[role="alertdialog"]')).not.toBeNull();

    button('Save without hours').click();
    http.expectOne('/api/vets/3/availability').flush([]);
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/vets/3');
  });

  it("tells a vet they can't change another vet's hours", async () => {
    signIn(['Vet'], 5);
    const { el } = await open([monday('09:00', '12:00')]);

    expect(el.textContent).toContain('You can only change your own hours');
    expect(el.querySelector('form')).toBeNull();
  });
});

describe('windowProblems', () => {
  it('mirrors the API: times set, end after start, 10-240 minute slots that fit', () => {
    expect(
      windowProblems([
        monday('', '12:00'),
        monday('12:00', '12:00'),
        { ...monday('13:00', '14:00'), slotDurationMinutes: 5 },
        { ...monday('15:00', '15:20'), slotDurationMinutes: 30 },
        monday('16:00', '17:00'),
      ]),
    ).toEqual([
      ['Enter a start and an end time.'],
      ['The window must end after it starts.'],
      ['Slots are 10 to 240 minutes long.'],
      ['The window must fit at least one slot.'],
      [],
    ]);
  });

  it('allows back-to-back windows and the same hours on different days', () => {
    expect(
      windowProblems([
        monday('09:00', '12:00'),
        monday('12:00', '15:00'),
        { ...monday('09:00', '12:00'), dayOfWeek: 'Tuesday' },
      ]),
    ).toEqual([[], [], []]);
  });
});
