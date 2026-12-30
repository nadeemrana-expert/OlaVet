import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  booleanAttribute,
  computed,
  contentChild,
  inject,
  input,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { RoleNames } from '../../../core/constants/permissions';
import { AppointmentItem, isOpen, isOver } from '../../appointment-item';
import { clinicDay, daysUntil } from '../../clinic-time';
import { Clock } from '../../clock';
import { WhenPipe } from '../../pipes/when.pipe';
import { IconComponent } from '../icon/icon.component';
import { PetAvatarComponent } from '../pet-avatar/pet-avatar.component';
import { StatusComponent } from '../status/status.component';
import { VisitStatusComponent } from './visit-status.component';

/** More visits than this that are over, and they fold into one row. */
const FOLD_ABOVE = 3;

interface Group {
  /** The clinic's day, for a heading; empty when the list has none. */
  day: string;
  /** "Today" says no date, so the date stands with it. */
  near: boolean;
  items: AppointmentItem[];
  /** The present comes before this one; -1 when it doesn't fall in this group. */
  nowAt: number;
  /** How many of today's are left out. */
  folded: number;
}

/**
 * Appointments as rows that open them: when, which pet and what for, with whom, and what is unusual about it.
 *
 * Project `<ng-template #end let-item>` to put something else where the status goes, such as a Confirm button.
 */
@Component({
  selector: 'app-appointment-rows',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    IconComponent,
    PetAvatarComponent,
    StatusComponent,
    VisitStatusComponent,
    WhenPipe,
  ],
  templateUrl: './appointment-rows.component.html',
  styleUrl: './appointment-rows.component.scss',
})
export class AppointmentRowsComponent {
  private readonly auth = inject(AuthService);
  private readonly isOwner = this.auth.hasRole(RoleNames.PetOwner);
  protected readonly clock = inject(Clock);

  /** In order of time, when they stand under days. */
  readonly items = input.required<AppointmentItem[]>();
  /** As an appointment book: each day once, beside or above its visits. */
  readonly byDay = input(false, { transform: booleanAttribute });
  /** What has been: no visit in it is done, next or still to come. */
  readonly past = input(false, { transform: booleanAttribute });
  /** All of today, which the heading above the list says: only the time. */
  readonly timeOnly = input(false, { transform: booleanAttribute });
  /** The level of the day headings: one below the heading the list stands under. */
  readonly headingLevel = input(2);
  /** On a pet's own page: lead with what the visit was for, and leave out the pet and its owner. */
  readonly onePet = input(false, { transform: booleanAttribute });
  /** On an owner's own page: leave out their name. */
  readonly oneOwner = input(false, { transform: booleanAttribute });
  /** The one to get ready for: it stands out from the rows around it. */
  readonly next = input<AppointmentItem>();

  protected readonly end = contentChild<TemplateRef<{ $implicit: AppointmentItem }>>('end');

  /** The reader asked for the visits of today that are over. */
  protected readonly unfolded = signal(false);
  protected readonly timed = computed(() => this.byDay() || this.timeOnly());
  /** Today's visits stand in it among those still to come. */
  private readonly aroundNow = computed(() => this.timed() && !this.past());
  protected readonly groups = computed((): Group[] => {
    const now = this.clock.now();
    const group = (day: string, items: AppointmentItem[]): Group => {
      const distance = day ? daysUntil(day, now) : 0;
      const plain = { day, near: Math.abs(distance) <= 1, items, nowAt: -1, folded: 0 };
      return this.aroundNow() && distance === 0 ? this.today(plain, now) : plain;
    };
    if (!this.byDay()) return [group('', this.items())];

    const days = new Map<string, AppointmentItem[]>();
    for (const item of this.items()) {
      const day = clinicDay(item.at);
      days.set(day, [...(days.get(day) ?? []), item]);
    }
    return [...days].map(([day, items]) => group(day, items));
  });

  /** Among today's visits: over and closed. One that is still open needs someone, so it stays in sight. */
  protected closed(item: AppointmentItem): boolean {
    return this.aroundNow() && !isOpen(item) && isOver(item, this.clock.now());
  }

  /** Who is on the other side of it: owners see the vet or lab, staff see the owner, admins both. */
  protected people(item: AppointmentItem): string[] {
    const ownPractice =
      this.auth.hasRole(RoleNames.LabTechnician) ||
      (this.auth.hasRole(RoleNames.Vet) && item.kind === 'vet');
    const provider = item.byVideo ? `${item.provider}, by video` : item.provider;
    if (this.onePet() || this.isOwner || (this.oneOwner() && !ownPractice)) return [provider];
    if (this.oneOwner()) return item.byVideo ? ['By video'] : [];
    return ownPractice
      ? [item.byVideo ? `${item.ownerName}, by video` : item.ownerName]
      : [item.ownerName, provider];
  }

  /** The address, for an owner who still has to go there. */
  protected place(item: AppointmentItem): string | null | undefined {
    const ahead = isOpen(item) && !isOver(item, this.clock.now());
    return this.isOwner && ahead && !item.byVideo ? item.location : null;
  }

  /** Today: where the present falls, and what is done out of the way when there is much of it. */
  private today(group: Group, now: Date): Group {
    if (group.items.every((item) => Date.parse(item.at) > +now)) return group; // nothing has begun
    const left = group.items.filter((item) => !this.closed(item));
    const folded = group.items.length - left.length;
    const items = this.unfolded() || folded <= FOLD_ABOVE ? group.items : left;
    const ahead = items.findIndex((item) => Date.parse(item.at) > +now);
    return {
      ...group,
      items,
      nowAt: ahead === -1 ? items.length : ahead,
      folded: group.items.length - items.length,
    };
  }
}
