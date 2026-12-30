import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  contentChild,
  inject,
  input,
  output,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { RoleNames } from '../../../core/constants/permissions';
import { MedicalRecord } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { MedicalRecordService } from '../../../core/services/medical-record.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { WhenPipe } from '../../../shared/pipes/when.pipe';
import { fileSize } from '../../../shared/text';

/**
 * A pet's medical records, to be read quickly: when, what was found, what was done about it, and by whom.
 *
 * Whoever may correct one gets an "Edit" beside it. That leads to the pet's page, which projects
 * `<ng-template #form let-record>` to put a form in the record's place.
 */
@Component({
  selector: 'app-record-rows',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, RouterLink, IconComponent, WhenPipe],
  templateUrl: './record-rows.component.html',
  styleUrl: './record-rows.component.scss',
})
export class RecordRowsComponent {
  private readonly auth = inject(AuthService);
  private readonly medicalRecords = inject(MedicalRecordService);

  readonly records = input.required<MedicalRecord[]>();
  /** The form that is open, as in the address: a record's id, or "new" for one elsewhere on the page. */
  readonly open = input<string | null>(null);
  readonly edit = output<number>();

  protected readonly form = contentChild<TemplateRef<{ $implicit: MedicalRecord }>>('form');
  protected readonly size = fileSize;

  protected isOpen({ canEdit, recordId }: MedicalRecord): boolean {
    return canEdit && this.open() === `${recordId}`;
  }

  /** Without a vet it came from the owner or an admin, and only the owner can tell which. */
  protected author({ vetId, vetName, canEdit }: MedicalRecord): string {
    const { vetId: ownVetId } = this.auth.currentUser() ?? {};
    if (vetId) return vetId === ownVetId ? 'by you' : (vetName ?? '');
    if (!this.auth.hasRole(RoleNames.PetOwner)) return 'without a vet';
    return canEdit ? 'added by you' : 'added by the clinic';
  }

  protected download({ recordId }: MedicalRecord): void {
    // The error interceptor says what went wrong.
    this.medicalRecords.downloadAttachment(recordId).subscribe({ error: () => undefined });
  }
}
