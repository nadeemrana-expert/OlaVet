import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MedicalRecordService } from '../../../core/services/medical-record.service';
import { PetService } from '../../../core/services/pet.service';
import { load } from '../../load';
import { patientFacts } from '../../pet';
import { WhenPipe } from '../../pipes/when.pipe';

/** What a vet wants to know before a pet comes in: what it is, its weight, and what was found the last time. */
@Component({
  selector: 'app-patient-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, WhenPipe],
  template: `
    @if (pet.value(); as pet) {
      <p>{{ facts(pet) }}</p>
    }
    @if (records.value(); as records) {
      @if (last(); as record) {
        <dl>
          <dt>Last record, {{ record.recordDate | when: 'day' }}</dt>
          @if (record.diagnosis) {
            <dd class="found">{{ record.diagnosis }}</dd>
          }
          @if (record.treatmentDescription) {
            <dd>{{ record.treatmentDescription }}</dd>
          }
        </dl>
      }
      @if (records.length) {
        <a class="all" routerLink="/medical-records" [queryParams]="{ petId: petId() }"
          >All records</a
        >
      } @else {
        <p class="none">No medical records yet.</p>
      }
    }
  `,
  styles: [
    `
      dl {
        margin: 0.9rem 0 0.25rem;
      }
      dt,
      .none {
        color: var(--ink-soft);
      }
      dt {
        font-size: var(--text-m);
      }
      .none {
        margin-top: 0.9rem;
      }
      .all {
        display: inline-block;
        padding-block: 0.4rem;
      }
      .found {
        font-weight: 600;
      }
      dd {
        overflow-wrap: anywhere;
        white-space: pre-line;
      }
    `,
  ],
})
export class PatientSummaryComponent {
  private readonly pets = inject(PetService);
  private readonly medicalRecords = inject(MedicalRecordService);

  readonly petId = input.required<number>();

  protected readonly pet = load(this.petId, (id) => this.pets.getById(id));
  protected readonly records = load(this.petId, (id) => this.medicalRecords.getByPet(id));

  protected readonly facts = patientFacts;
  /** The newest one that says something about its health: an invoice alone doesn't. */
  protected readonly last = computed(() =>
    this.records.value()?.find((r) => r.diagnosis || r.treatmentDescription),
  );
}
