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

  function says(role: string, status: AppointmentStatus, at: string): string {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { hasRole: (r: string) => r === role } }],
    });
    const fixture = TestBed.createComponent(VisitStatusComponent);
    fixture.componentRef.setInput('item', { status, at } as AppointmentItem);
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

  it('tells an owner what is not settled yet, and staff what they have to answer', () => {
    expect(says('PetOwner', 'Pending', tomorrow)).toBe('Unconfirmed');
    expect(says('Vet', 'Pending', tomorrow)).toBe('Pending');
    expect(says('Vet', 'Pending', lastWeek)).toBe('Never answered');
  });

  it('tells staff which visits nobody has closed', () => {
    expect(says('Vet', 'Confirmed', thisMorning)).toBe('Not closed');
    expect(says('Admin', 'Confirmed', lastWeek)).toBe('Not closed');
    expect(says('Vet', 'Confirmed', '2026-12-30T04:30:00Z')).toBe(''); // still under way
  });

  it("tells done from to do among today's visits", () => {
    expect(says('Vet', 'Completed', thisMorning)).toBe('Completed');
  });

  it('always says what did not go ahead', () => {
    expect(says('Vet', 'NoShow', lastWeek)).toBe('No-show');
    expect(says('PetOwner', 'Rejected', lastWeek)).toBe('Rejected');
  });
});
