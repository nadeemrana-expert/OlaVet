import { TestBed } from '@angular/core/testing';
import { AppointmentStatus } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { textOf } from '../../../../testing';
import { AppointmentItem } from '../../appointment-item';
import { VisitStatusComponent } from './visit-status.component';

describe('VisitStatusComponent', () => {
  // 10:00 AM in the clinic
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  function says(
    role: string,
    status: AppointmentStatus,
    at: string,
    given: Partial<AppointmentItem> = {},
  ): string {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { hasRole: (r: string) => r === role } }],
    });
    const fixture = TestBed.createComponent(VisitStatusComponent);
    fixture.componentRef.setInput('item', { kind: 'vet', status, at, ...given });
    fixture.detectChanges();
    return textOf(fixture.nativeElement);
  }
  const tomorrow = '2026-12-31T05:00:00Z';
  const thisMorning = '2026-12-30T03:30:00Z';
  const lastWeek = '2026-12-22T05:00:00Z';

  it('leaves out what goes without saying', () => {
    expect(says('Vet', 'Confirmed', tomorrow)).toBe('');
    expect(says('PetOwner', 'Confirmed', tomorrow)).toBe('');
    expect(says('PetOwner', 'Confirmed', thisMorning)).toBe('');
    expect(says('Vet', 'Completed', lastWeek)).toBe('');
    expect(says('PetOwner', 'Completed', lastWeek)).toBe('');
  });

  it('asks only those who can answer a request, and tells the others that it is not settled', () => {
    expect(says('Vet', 'Pending', tomorrow)).toBe('Pending');
    expect(says('Admin', 'Pending', tomorrow)).toBe('Pending');
    expect(says('PetOwner', 'Pending', tomorrow)).toBe('Unconfirmed');
    expect(says('Vet', 'Pending', tomorrow, { kind: 'lab' })).toBe('Unconfirmed');
    expect(says('Vet', 'Pending', lastWeek)).toBe('Never answered');
  });

  it('tells whoever can close a visit that nobody has, an admin only once the day is over', () => {
    expect(says('Vet', 'Confirmed', thisMorning)).toBe('Not closed');
    expect(says('Vet', 'Confirmed', '2026-12-30T04:30:00Z')).toBe(''); // still under way
    expect(says('Admin', 'Confirmed', thisMorning)).toBe('');
    expect(says('Admin', 'Confirmed', lastWeek)).toBe('Not closed');
    expect(says('PetOwner', 'Confirmed', lastWeek)).toBe('');
  });

  it('tells everyone else that the results of a test are not in yet', () => {
    const tests = { kind: 'lab', resultsMissing: 1 } as const;
    expect(says('PetOwner', 'Confirmed', lastWeek, tests)).toBe('No results yet');
    expect(says('Vet', 'Confirmed', thisMorning, tests)).toBe('No results yet');
    expect(says('LabTechnician', 'Confirmed', thisMorning, tests)).toBe('Not closed');
  });

  it('always says what did not go ahead', () => {
    expect(says('Vet', 'NoShow', lastWeek)).toBe('No-show');
    expect(says('PetOwner', 'NoShow', lastWeek)).toBe('Missed');
    expect(says('PetOwner', 'Rejected', lastWeek)).toBe('Declined');
  });
});
