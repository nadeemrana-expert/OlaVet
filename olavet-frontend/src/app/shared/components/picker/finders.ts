import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Pet, PetOwner } from '../../../core/models';
import { PetOwnerService } from '../../../core/services/pet-owner.service';
import { PetService } from '../../../core/services/pet.service';
import { PickerOption } from './picker.component';

/** As many as fit under a field without scrolling much. */
const AT_ONCE = 8;

export const ownerOption = (owner: PetOwner): PickerOption<PetOwner> => ({
  id: owner.petOwnerId,
  name: owner.ownerName,
  detail: owner.email,
  item: owner,
});
export const petOption = (pet: Pet): PickerOption<Pet> => ({
  id: pet.petId,
  name: pet.name,
  detail: `${pet.breed || pet.species}, of ${pet.ownerName}`,
  item: pet,
});

/** What `<app-picker>` can look for: `protected readonly find = inject(Finders)`, then `[find]="find.owners"`. */
@Injectable({ providedIn: 'root' })
export class Finders {
  private readonly ownerService = inject(PetOwnerService);
  private readonly petService = inject(PetService);

  /** By name or email. */
  readonly owners = (text: string): Observable<PickerOption<PetOwner>[]> =>
    (text
      ? this.ownerService.search(text)
      : this.ownerService.getAll(1, AT_ONCE).pipe(map((page) => page.items))
    ).pipe(map((owners) => owners.slice(0, AT_ONCE).map(ownerOption)));

  /** By name, breed or owner. */
  readonly pets = (text: string): Observable<PickerOption<Pet>[]> =>
    this.petService
      .getAll(1, AT_ONCE, { search: text })
      .pipe(map((page) => page.items.map(petOption)));
}
