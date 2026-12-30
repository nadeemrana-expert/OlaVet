import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable, map, of } from 'rxjs';
import { RoleNames } from '../../../core/constants/permissions';
import { LabAppointment, VetAppointment } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { LabService } from '../../../core/services/lab.service';
import { PetOwnerService } from '../../../core/services/pet-owner.service';
import { PetService } from '../../../core/services/pet.service';
import { VetService } from '../../../core/services/vet.service';
import { appointmentItem } from '../../../shared/appointment-item';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { load } from '../../../shared/load';
import { patientFacts } from '../../../shared/pet';

/**
 * Under a visit's time: everyone in it but the reader, whom to call, and where it takes place. A lab, which the API
 * gives no owner's number, reads what kind of animal is coming instead.
 */
@Component({
  selector: 'app-visit-facts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  template: `
    <p class="meta">
      @for (person of people(); track person.name) {
        @if (person.link) {
          <a [routerLink]="person.link">{{ person.name }}</a>
        } @else {
          <span>{{ person.name }}</span>
        }
        @if ($first && more.value()) {
          @if (isLab) {
            <span>{{ more.value() }}</span>
          } @else {
            <a [href]="'tel:' + more.value()?.replaceAll(' ', '')">{{ more.value() }}</a>
          }
        }
      }
      @if (item().byVideo) {
        <span><app-icon name="video" [size]="16" /> By video</span>
      } @else if (isOwner || isAdmin) {
        <span>{{ item().location }}</span>
      }
    </p>
  `,
})
export class VisitFactsComponent {
  private readonly vets = inject(VetService);
  private readonly labs = inject(LabService);
  private readonly owners = inject(PetOwnerService);
  private readonly pets = inject(PetService);
  private readonly auth = inject(AuthService);
  private readonly isVet = this.auth.hasRole(RoleNames.Vet);
  protected readonly isLab = this.auth.hasRole(RoleNames.LabTechnician);
  protected readonly isOwner = this.auth.hasRole(RoleNames.PetOwner);
  protected readonly isAdmin = this.auth.hasRole(RoleNames.Admin);

  readonly visit = input.required<VetAppointment | LabAppointment>();
  protected readonly item = computed(() => appointmentItem(this.visit()));

  /** Each with their page, where the reader may open it. */
  protected readonly people = computed((): { name: string; link?: (string | number)[] }[] => {
    const visit = this.visit();
    const owner = {
      name: visit.ownerName,
      link: this.isLab ? undefined : ['/pet-owners', visit.petOwnerId],
    };
    const provider =
      'vetId' in visit
        ? { name: visit.vetName, link: ['/vets', visit.vetId] }
        : { name: visit.labName, link: this.isVet ? undefined : ['/labs', visit.labId] };
    if (this.isOwner) return [provider];
    if (this.isAdmin) {
      const pet = { name: `${visit.petName}'s page`, link: ['/pets', visit.petId] };
      return [pet, owner, provider];
    }
    return this.isLab || (this.isVet && 'vetId' in visit) ? [owner] : [owner, provider];
  });

  /** What the visit doesn't say of the first of them: a number or, for a lab, the pet. An admin has their pages. */
  protected readonly more = load(
    computed(() => this.item().link.join('/')), // once, not again after every change
    (): Observable<string> => {
      const visit = this.visit();
      if (this.isAdmin) return of('');
      if (this.isLab) return this.pets.getById(visit.petId).pipe(map((pet) => patientFacts(pet)));
      const other: Observable<{ contactNumber: string }> = this.isVet
        ? this.owners.getById(visit.petOwnerId)
        : 'vetId' in visit
          ? this.vets.getById(visit.vetId)
          : this.labs.getById(visit.labId);
      return other.pipe(map(({ contactNumber }) => contactNumber));
    },
  );
}
