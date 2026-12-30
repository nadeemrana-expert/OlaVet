import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  booleanAttribute,
  computed,
  contentChild,
  inject,
  input,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { RoleNames } from '../../../core/constants/permissions';
import { Pet } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { daysUntil } from '../../clinic-time';
import { patientFacts, petFacts } from '../../pet';
import { WhenPipe } from '../../pipes/when.pipe';
import { IconComponent } from '../icon/icon.component';
import { PetAvatarComponent } from '../pet-avatar/pet-avatar.component';

/**
 * Pets as rows that open their pages. Among one owner's pets each says when it is seen next and was seen last, and one
 * with nothing coming up can be booked for. Among a vet's patients it says whose it is, and the one visit that counts.
 *
 * Project `<ng-template #note let-pet>` for a line under a pet that has something else to say.
 */
@Component({
  selector: 'app-pet-rows',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, RouterLink, IconComponent, PetAvatarComponent, WhenPipe],
  templateUrl: './pet-rows.component.html',
  styleUrl: './pet-rows.component.scss',
})
export class PetRowsComponent {
  private readonly auth = inject(AuthService);
  private readonly isOwner = this.auth.hasRole(RoleNames.PetOwner);

  readonly pets = input.required<Pet[]>();
  /** For staff, on an owner's own page: leave out whose they are. An owner's list never says it. */
  readonly oneOwner = input(false, { transform: booleanAttribute });

  protected readonly note = contentChild<TemplateRef<{ $implicit: Pet }>>('note');

  protected readonly ofOne = computed(() => this.isOwner || this.oneOwner());
  /** Owners book, and an admin for them. */
  protected readonly canBook = !this.auth.hasRole(RoleNames.Vet);
  protected readonly facts = this.isOwner ? petFacts : patientFacts;

  protected visits(pet: Pet) {
    const next = { label: 'Next visit', at: pet.nextVisitAt, none: 'None booked', due: false };
    const last = { label: 'Last visit', at: pet.lastVisitAt, none: 'Not yet', due: isDue(pet) };
    if (this.ofOne()) return [next, last];
    return [pet.nextVisitAt ? next : last];
  }
  /** Most patients have a visit coming up: only the others need a word beside the day. */
  protected isPlain(pet: Pet): boolean {
    return !this.ofOne() && !!pet.nextVisitAt;
  }
}

/** Nothing booked, and not seen for a year: time for a check-up. */
const isDue = ({ nextVisitAt, lastVisitAt }: Pet): boolean =>
  !nextVisitAt && !!lastVisitAt && daysUntil(lastVisitAt) < -365;
