import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { Observable, concat } from 'rxjs';
import { RoleNames } from '../../../core/constants/permissions';
import { LabAppointment, LabAppointmentTest } from '../../../core/models';
import { AppointmentService } from '../../../core/services/appointment.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { FileFieldComponent } from '../../../shared/components/file-field/file-field.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { WhenPipe } from '../../../shared/pipes/when.pipe';
import { fileSize } from '../../../shared/text';
import { UnsavedChanges } from '../../../shared/unsaved-changes';

/**
 * What came of one test: a text, a file, or both. The lab has the fields in front of it until there is a result, and
 * can correct it later; an admin can do the same, on request.
 */
@Component({
  selector: 'app-lab-result',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FileFieldComponent, IconComponent, WhenPipe],
  template: `
    <div class="head">
      <h3 [id]="'test-' + test().labAppointmentTestId">{{ test().testName }}</h3>
      <small>{{ test().resultDate | when }}</small>
      @if (canEnter && !editing()) {
        <button type="button" class="link-button" (click)="correcting.set(true)">
          {{ hasResult() ? 'Correct' : 'Enter'
          }}<span class="sr-only"> the result of {{ test().testName }}</span>
        </button>
      }
    </div>
    @if (editing()) {
      <textarea
        #field
        rows="2"
        maxlength="2000"
        [attr.aria-labelledby]="'test-' + test().labAppointmentTestId"
        [disabled]="saving()"
        [value]="text()"
        (input)="text.set(field.value)"
      ></textarea>
      @if (emptied()) {
        <p class="error" role="alert">A result can be corrected, but not taken away.</p>
      }
      <div class="save">
        <app-file-field
          [label]="test().resultFile ? 'Replace the file' : 'Attach a file'"
          [disabled]="saving()"
          [(file)]="file"
        />
        <div class="buttons">
          @if (correcting()) {
            <button type="button" class="link-button" [disabled]="saving()" (click)="stop()">
              Cancel
            </button>
          }
          <button
            type="button"
            class="btn-sm"
            [disabled]="saving() || emptied() || !changed()"
            (click)="save()"
          >
            Save<span class="sr-only"> the result of {{ test().testName }}</span>
          </button>
        </div>
      </div>
    } @else {
      @if (test().testResult) {
        <p class="text">{{ test().testResult }}</p>
      } @else if (!test().resultFile) {
        <p class="none">No result yet</p>
      }
      @if (test().resultFile; as file) {
        <button type="button" class="link-button" (click)="download()">
          <app-icon name="clip" [size]="16" /> {{ file.fileName }} ({{ size(file.sizeBytes) }})
        </button>
      }
    }
  `,
  styles: [
    `
      .head,
      .save,
      .buttons {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.4rem 1.25rem;
      }
      .head {
        align-items: baseline;
        margin-bottom: 0.15rem;
      }
      h3 {
        margin-right: auto;
      }
      .buttons {
        margin-left: auto;
      }
      .link-button {
        min-height: 40px; /* for a thumb, without moving the lines apart */
        margin-block: -8px;
        overflow-wrap: anywhere;
      }
      textarea {
        margin: 0.3rem 0 0.5rem;
      }
      .error {
        margin-bottom: 0.5rem;
      }
      .text {
        max-width: 70ch;
        overflow-wrap: anywhere;
        white-space: pre-line;
      }
      .none {
        color: var(--ink-soft);
      }
    `,
  ],
})
export class LabResultComponent {
  private readonly appointments = inject(AppointmentService);
  private readonly notify = inject(NotificationService);
  private readonly auth = inject(AuthService);
  private readonly isLab = this.auth.hasRole(RoleNames.LabTechnician);
  protected readonly canEnter = this.isLab || this.auth.hasRole(RoleNames.Admin);

  readonly visitId = input.required<number>();
  readonly test = input.required<LabAppointmentTest>();
  /** The visit as the API has it now, with the result in it. */
  readonly saved = output<LabAppointment>();

  protected readonly hasResult = computed(
    () => !!this.test().testResult || !!this.test().resultFile,
  );
  protected readonly correcting = signal(false);
  protected readonly saving = signal(false);
  protected readonly editing = computed(
    () =>
      this.canEnter && (this.correcting() || this.saving() || (this.isLab && !this.hasResult())),
  );

  /** Its own signal: saving another test brings the whole visit anew, which mustn't undo what is typed here. */
  private readonly savedText = computed(() => this.test().testResult ?? '');
  protected readonly text = linkedSignal(() => this.savedText());
  protected readonly file = signal<File | null>(null);
  protected readonly changed = computed(
    () => !!this.file() || this.text().trim() !== this.savedText(),
  );
  protected readonly emptied = computed(() => !!this.savedText() && !this.text().trim());

  protected readonly size = fileSize;

  constructor() {
    inject(UnsavedChanges).watch(this.changed);
  }

  protected save(): void {
    const { labAppointmentTestId: testId, testName } = this.test();
    const testResult = this.text().trim();
    const file = this.file();
    const requests: Observable<LabAppointment>[] = [];
    if (testResult !== this.savedText()) {
      requests.push(this.appointments.recordLabResult(this.visitId(), testId, { testResult }));
    }
    if (file) {
      requests.push(this.appointments.uploadLabResultFile(this.visitId(), testId, file));
    }
    this.saving.set(true);
    concat(...requests).subscribe({
      next: (visit) => this.saved.emit(visit),
      complete: () => {
        this.stop();
        this.saving.set(false);
        this.notify.success('Result saved', testName);
      },
      error: () => {
        // The error interceptor has said why. The text may be in and the file not: the fields stay for another try.
        this.correcting.set(this.hasResult());
        this.saving.set(false);
      },
    });
  }

  protected stop(): void {
    this.text.set(this.savedText());
    this.file.set(null);
    this.correcting.set(false);
  }

  protected download(): void {
    const { labAppointmentTestId: testId } = this.test();
    this.appointments.downloadLabResultFile(this.visitId(), testId).subscribe();
  }
}
