import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { map, of } from 'rxjs';
import { Permissions, RoleNames } from '../../core/constants/permissions';
import { pageTitle } from '../../core/page-title.strategy';
import { AuthService } from '../../core/services/auth.service';
import { MedicalRecordService } from '../../core/services/medical-record.service';
import { PetService } from '../../core/services/pet.service';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../shared/components/load-state/load-state.component';
import { PetAvatarComponent } from '../../shared/components/pet-avatar/pet-avatar.component';
import { Finders } from '../../shared/components/picker/finders';
import { PickerComponent, PickerOption } from '../../shared/components/picker/picker.component';
import { load } from '../../shared/load';
import { patientFacts, petFacts } from '../../shared/pet';
import { urlFilters } from '../../shared/url-filters';
import { RecentPatientsComponent } from './recent-patients/recent-patients.component';
import { RecordRowsComponent } from './record-rows/record-rows.component';

/**
 * One pet's medical history, without the rest of its page. Whose it is stands in the address (?petId=), so that other
 * pages can link to it. Owners start with their first pet, staff look for a patient.
 */
@Component({
  selector: 'app-medical-records',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    ReactiveFormsModule,
    RouterLink,
    EmptyStateComponent,
    IconComponent,
    LoadStateComponent,
    PetAvatarComponent,
    PickerComponent,
    RecentPatientsComponent,
    RecordRowsComponent,
  ],
  templateUrl: './medical-records.component.html',
  styleUrl: './medical-records.component.scss',
})
export class MedicalRecordsComponent {
  private readonly petService = inject(PetService);
  private readonly medicalRecords = inject(MedicalRecordService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly isOwner = this.auth.hasRole(RoleNames.PetOwner);
  protected readonly isVet = this.auth.hasRole(RoleNames.Vet);
  protected readonly canWrite = this.auth.hasPermission(Permissions.RecordsCreate);
  protected readonly find = inject(Finders);
  protected readonly facts = this.isOwner ? petFacts : patientFacts;
  private readonly filters = urlFilters({ petId: 0 });

  /** An owner's own, for the tabs. */
  protected readonly pets = load(() =>
    this.isOwner ? this.petService.getAll(1, 50).pipe(map((page) => page.items)) : of([]),
  );
  protected readonly hasTabs = computed(() => (this.pets.value()?.length ?? 0) > 1);
  protected readonly petId = computed(
    () => this.filters.value().petId || (this.pets.value()?.[0]?.petId ?? 0),
  );
  private readonly patient = load(this.petId, (id) =>
    id && !this.isOwner ? this.petService.getById(id) : of(undefined),
  );
  protected readonly pet = computed(
    () => this.patient.value() ?? this.pets.value()?.find((pet) => pet.petId === this.petId()),
  );
  protected readonly records = load(this.petId, (id) =>
    id ? this.medicalRecords.getByPet(id) : of(undefined),
  );

  /** The page names the chosen one, so this field is always free for the next. */
  protected readonly search = new FormControl<PickerOption | null>(null);
  protected readonly searchLabel = computed(() => {
    if (!this.petId()) return 'Whose records?';
    return this.isVet ? 'Another patient' : 'Another pet';
  });

  constructor() {
    pageTitle(() => this.pet() && `${this.pet()?.name}'s records`);
  }

  protected choose(option: PickerOption | null): void {
    if (!option) return;
    this.search.setValue(null);
    void this.router.navigate(['/medical-records'], { queryParams: { petId: option.id } });
  }
}
